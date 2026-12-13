import { inject, Injectable } from '@angular/core';
import { forkJoin, map, type Observable, of, switchMap } from 'rxjs';

import { ApiService } from '../api/api.service';
import type { ListQuery, Page } from '../api/api.types';
import { AuthService } from '../auth/auth.service';
import { CHECK_TYPES, type CheckType } from '../constants/check-types';
import type {
  CheckRecord,
  DashboardSummary,
  Employee,
  EmployeeBody,
  Lot,
  LotStats,
  RecentCheck,
  Ref,
  VerificationSummary,
} from '../models';

/** API's largest page. */
export const MAX_PAGE = 100;

/**
 * Everything the client dashboard reads and writes on the BGV API.
 * Every list is narrowed to the signed-in client's company when the API reports one.
 */
@Injectable({ providedIn: 'root' })
export class ClientDataService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  private scope(query: ListQuery = {}): ListQuery {
    const company = this.auth.companyId();
    return company ? { company_id: company, ...query } : query;
  }

  // ---- dashboard ----------------------------------------------------------

  dashboard(lotId?: number): Observable<DashboardSummary> {
    return this.api.get<DashboardSummary>('dashboard', this.scope({ lot_id: lotId }));
  }

  recent(limit = 6): Observable<RecentCheck[]> {
    return this.api.get<RecentCheck[]>('verifications/recent', this.scope({ limit }));
  }

  /** Overall and per-check status for a company/lot; checks for the named employees. */
  summary(scope: { lot_id?: number } = {}, employeeIds: number[] = []): Observable<VerificationSummary> {
    return this.api.get<VerificationSummary>(
      'verification-summary',
      this.scope({ ...scope, employee_ids: employeeIds.length ? employeeIds.join(',') : undefined }),
    );
  }

  /** Per-check status for any number of employees (the API takes 100 at a time). */
  summaryFor(employeeIds: number[], scope: { lot_id?: number } = {}): Observable<VerificationSummary['items']> {
    if (!employeeIds.length) return of([]);
    const chunks: number[][] = [];
    for (let i = 0; i < employeeIds.length; i += MAX_PAGE) chunks.push(employeeIds.slice(i, i + MAX_PAGE));
    return forkJoin(chunks.map(c => this.summary(scope, c))).pipe(map(all => all.flatMap(s => s.items)));
  }

  /** The verification statuses a check record can have, for filters. */
  statuses(): Observable<Ref[]> {
    return this.api
      .list<{ id: number; title: string; is_active: boolean }>('verification-statuses', { per_page: MAX_PAGE })
      .pipe(map(p => p.items.filter(s => s.is_active).map(s => ({ id: s.id, name: s.title }))));
  }

  // ---- lots ---------------------------------------------------------------

  /** Lots with their employees' status counts. Filters: `search`, `is_active`, `page`, `per_page`. */
  lotStats(query: ListQuery = {}): Observable<Page<LotStats>> {
    return this.api.list<LotStats>('lots/stats', this.scope(query));
  }

  lot(id: number): Observable<Lot> {
    return this.api.get<Lot>(`lots/${id}`);
  }

  /** Active lots as `{ id, name }`, for pickers. */
  lotOptions(): Observable<Ref[]> {
    return this.api
      .list<Lot>('lots', this.scope({ is_active: true, per_page: MAX_PAGE }))
      .pipe(map(p => p.items.map(l => ({ id: l.id, name: l.name }))));
  }

  // ---- employees ----------------------------------------------------------

  /** Filters: `search`, `lot_id`, `check_status`, `is_active`, `page`, `per_page`. */
  employees(query: ListQuery = {}): Observable<Page<Employee>> {
    return this.api.list<Employee>('employees', this.scope(query));
  }

  /** Every employee matching the filters, page by page (for exports). */
  allEmployees(query: ListQuery = {}): Observable<Employee[]> {
    return this.employees({ ...query, page: 1, per_page: MAX_PAGE }).pipe(
      switchMap(first => {
        const rest = Array.from({ length: Math.max(0, first.meta.last_page - 1) }, (_, i) =>
          this.employees({ ...query, page: i + 2, per_page: MAX_PAGE }),
        );
        return rest.length
          ? forkJoin(rest).pipe(map(pages => [first, ...pages].flatMap(p => p.items)))
          : of(first.items);
      }),
    );
  }

  employee(id: number): Observable<Employee> {
    return this.api.get<Employee>(`employees/${id}`);
  }

  createEmployee(body: EmployeeBody): Observable<Employee> {
    return this.api.post<Employee>('employees', body);
  }

  // ---- checks -------------------------------------------------------------

  /** One page of check records of a type. Filters: `employee_id`, `verification_status_id`. */
  checks(type: CheckType, query: ListQuery = {}): Observable<Page<CheckRecord>> {
    return this.api.list<CheckRecord>(`${type}-verifications`, query);
  }

  /** Every check record of an employee, by type; types with none are left out. */
  employeeChecks(employeeId: number): Observable<{ type: CheckType; records: CheckRecord[] }[]> {
    return forkJoin(
      CHECK_TYPES.map(t =>
        this.checks(t.key, { employee_id: employeeId, per_page: MAX_PAGE }).pipe(
          map(p => ({ type: t.key, records: p.items })),
        ),
      ),
    ).pipe(map(all => all.filter(g => g.records.length)));
  }
}
