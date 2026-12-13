import { HttpErrorResponse, type HttpInterceptorFn, type HttpRequest, HttpResponse } from '@angular/common/http';
import { delay, type Observable, of, throwError } from 'rxjs';

import { API_BASE } from '../api/api.service';
import type { ApiResponse, PageMeta } from '../api/api.types';
import type { CheckStatus } from '../constants/check-status';
import { CHECK_TYPES, type CheckType, isCheckType } from '../constants/check-types';
import type { CheckRecord, EmployeeBody } from '../models';
import { buildDemoDb, type DemoDb, DEMO_USER, newEmployee, RANKED, STATUS_REFS, statusKey } from './demo-data';

/**
 * Demo mode: answers every BGV API call from stub data in the browser, so the dashboard
 * runs with no backend. Turned on by `demo: true` in the environment file.
 * Responses use the real API's shapes and envelope, so switching it off needs no other change.
 */
let db: DemoDb | null = null;
const LATENCY = 250;

export const demoInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_BASE)) return next(req);
  db ??= buildDemoDb();
  const path = req.url.slice(API_BASE.length).replace(/^\/+/, '').split('?')[0];
  try {
    return route(db, req, path).pipe(delay(LATENCY));
  } catch (e) {
    return fail(500, e instanceof Error ? e.message : 'Demo error');
  }
};

function route(d: DemoDb, req: HttpRequest<unknown>, path: string): Observable<HttpResponse<ApiResponse<unknown>>> {
  const q = (k: string) => req.params.get(k) ?? '';
  const num = (k: string) => Number(q(k)) || 0;
  let m: RegExpExecArray | null;

  // ---- auth
  if (path === 'auth/login') {
    const body = req.body as { email?: string; password?: string };
    if (!body?.email || !body?.password) return fail(422, 'Email and password are required');
    return ok({ access_token: 'demo-token', token_type: 'Bearer', expires_in: 0, user: DEMO_USER });
  }
  if (path === 'auth/me') return ok(DEMO_USER);
  if (path.startsWith('auth/')) return ok(null, 'Done');

  // ---- dashboard
  if (path === 'dashboard') {
    const scoped = scopeEmployees(d, num('lot_id'));
    const ids = new Set(scoped.map(e => e.id));
    const all = CHECK_TYPES.flatMap(t => d.checks[t.key].filter(r => ids.has(r.employee.id)).map(r => statusKey(r.verification_status)));
    const n = (s: CheckStatus) => all.filter(x => x === s).length;
    return ok({
      employees: scoped.length,
      companies: 1,
      initiated: n('initiated'),
      in_progress: n('in_progress') + n('on_hold'),
      insufficient: n('insufficient'),
      cleared: n('cleared') + n('closed'),
      discrepancies: n('discrepancy'),
      by_type: CHECK_TYPES.map(t => {
        const recs = d.checks[t.key].filter(r => ids.has(r.employee.id));
        return { type: t.key, total: recs.length, cleared: recs.filter(r => ['cleared', 'closed'].includes(statusKey(r.verification_status))).length };
      }),
    });
  }
  if (path === 'verifications/recent') {
    const ids = new Set(scopeEmployees(d, num('lot_id')).map(e => e.id));
    const rows = CHECK_TYPES.flatMap(t => d.checks[t.key].filter(r => ids.has(r.employee.id)).map(r => ({ type: t.key, r })))
      .sort((a, b) => b.r.updated_at.localeCompare(a.r.updated_at))
      .slice(0, num('limit') || 10)
      .map(({ type, r }) => {
        const e = d.employees.find(x => x.id === r.employee.id)!;
        return { id: r.id, type, verification_status: r.verification_status, client_review: r.client_review, initiated_at: r.initiated_at, employee: { id: e.id, first_name: e.first_name, last_name: e.last_name, email: e.email, mobile: e.mobile, company: e.company, lot: e.lot } };
      });
    return ok(rows);
  }
  if (path === 'verification-summary') {
    const scoped = scopeEmployees(d, num('lot_id'));
    const overall = Object.fromEntries(RANKED.map(s => [s, 0])) as Record<CheckStatus, number>;
    for (const e of scoped) overall[overallOf(d, e.id)]++;
    const wanted = q('employee_ids').split(',').map(Number).filter(Boolean);
    return ok({ employees: scoped.length, overall, items: wanted.map(id => ({ employee_id: id, overall: overallOf(d, id), checks: checksOf(d, id) })) });
  }

  // ---- lots
  if (path === 'lots/stats' || path === 'lots') {
    const search = q('search').toLowerCase();
    const active = q('is_active');
    const lots = d.lots
      .filter(l => !search || l.name.toLowerCase().includes(search))
      .filter(l => active === '' || String(l.is_active) === active)
      .sort((a, b) => Number(b.is_active) - Number(a.is_active) || b.created_at.localeCompare(a.created_at));
    const rows: unknown[] = path === 'lots' ? lots : lots.map(l => {
      const emps = d.employees.filter(e => e.lot?.id === l.id);
      const overall = Object.fromEntries(RANKED.map(s => [s, 0])) as Record<CheckStatus, number>;
      for (const e of emps) overall[overallOf(d, e.id)]++;
      return { id: l.id, name: l.name, is_active: l.is_active, created_at: l.created_at, employees: emps.length, overall };
    });
    return paged(rows, req);
  }
  if ((m = /^lots\/(\d+)$/.exec(path))) {
    const lot = d.lots.find(l => l.id === +m![1]);
    return lot ? ok(lot) : fail(404, 'Lot not found');
  }

  // ---- employees
  if (path === 'employees' && req.method === 'POST') {
    const b = req.body as EmployeeBody;
    const errors: Record<string, string> = {};
    if (!b.first_name?.trim()) errors['first_name'] = 'first_name is required';
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(b.email ?? '')) errors['email'] = 'email must be a valid email address';
    else if (d.employees.some(e => e.email.toLowerCase() === b.email.toLowerCase())) errors['email'] = 'email has already been taken';
    if (b.mobile && !/^\d{10,15}$/.test(b.mobile)) errors['mobile'] = 'mobile must be 10 to 15 digits';
    if (Object.keys(errors).length) return fail(422, 'The given data was invalid', errors);
    return ok(newEmployee(d, b), 'Employee created successfully', 201);
  }
  if (path === 'employees') {
    const search = q('search').toLowerCase();
    const status = q('check_status');
    const rows = scopeEmployees(d, num('lot_id'))
      .filter(e => !search || `${e.first_name} ${e.last_name ?? ''} ${e.email}`.toLowerCase().includes(search))
      .filter(e => !status || overallOf(d, e.id) === status)
      .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? '') || b.id - a.id);
    return paged(rows, req);
  }
  if ((m = /^employees\/(\d+)$/.exec(path))) {
    const e = d.employees.find(x => x.id === +m![1]);
    return e ? ok(e) : fail(404, 'Employee not found');
  }

  // ---- checks
  if (path === 'verification-statuses') return paged(STATUS_REFS.map(s => ({ id: s.id, title: s.name, is_active: true })), req);
  if ((m = /^([a-z]+)-verifications$/.exec(path)) && isCheckType(m[1])) {
    const emp = num('employee_id');
    const st = num('verification_status_id');
    const rows = d.checks[m[1] as CheckType]
      .filter(r => !emp || r.employee.id === emp)
      .filter(r => !st || r.verification_status.id === st)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    return paged(rows, req);
  }

  return fail(404, `Demo mode has no data for /${path}`);
}

function scopeEmployees(d: DemoDb, lotId: number) {
  return d.employees.filter(e => !lotId || e.lot?.id === lotId);
}

function checksOf(d: DemoDb, id: number): Partial<Record<CheckType, CheckStatus>> {
  const out: Partial<Record<CheckType, CheckStatus>> = {};
  for (const t of CHECK_TYPES) {
    const recs: CheckRecord[] = d.checks[t.key].filter(r => r.employee.id === id);
    if (recs.length) out[t.key] = recs.map(r => statusKey(r.verification_status)).reduce((w, s) => (RANKED.indexOf(s) > RANKED.indexOf(w) ? s : w));
  }
  return out;
}

function overallOf(d: DemoDb, id: number): CheckStatus {
  return Object.values(checksOf(d, id)).reduce<CheckStatus>((w, s) => (RANKED.indexOf(s!) > RANKED.indexOf(w) ? s! : w), 'not_started');
}

function ok<T>(data: T, message = 'OK', status = 200, meta?: PageMeta) {
  return of(new HttpResponse<ApiResponse<T>>({ status, body: { success: true, message, data, ...(meta ? { meta } : {}) } }));
}

function paged<T>(rows: T[], req: HttpRequest<unknown>) {
  const perPage = Math.min(100, Number(req.params.get('per_page')) || 15);
  const page = Math.max(1, Number(req.params.get('page')) || 1);
  const meta: PageMeta = { page, per_page: perPage, total: rows.length, last_page: Math.max(1, Math.ceil(rows.length / perPage)) };
  return ok(rows.slice((page - 1) * perPage, page * perPage), 'OK', 200, meta);
}

function fail(status: number, message: string, errors?: Record<string, string>): Observable<never> {
  return throwError(() => new HttpErrorResponse({ status, error: { success: false, message, errors } })).pipe(delay(LATENCY));
}
