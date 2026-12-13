import { concat, defer, delay, map, mergeMap, type Observable, of, take, throwError, timer } from 'rxjs';

import type { ApiError } from '../api/api.types';
import type { Ref, VerificationTypeKey } from '../models';
import type { InviteRefTable } from './invite-fields';
import type { InviteApi } from './invite-api';
import type {
  InviteDetails,
  InviteDraft,
  InviteReceipt,
  InviteSubmitBody,
  UploadEvent,
} from './invite.types';

/**
 * In-browser stand-in for the candidate-invite endpoints, used while `useStubApi`
 * is on. Drafts and submissions live in localStorage per token, so a reload keeps
 * progress like the real API would.
 *
 * Tokens that show each state:
 * - `demo` (or any other token): pending, 5 checks
 * - `all`: pending, all 8 checks
 * - `expired`, `submitted`: those states
 * - `invalid`: 404
 */
export class InviteStubApi implements InviteApi {
  get(token: string): Observable<InviteDetails> {
    return defer(() => {
      if (token === 'invalid') return fail(404, 'We couldn’t find this invite. Check the link in your email.');
      const receipt = read<InviteReceipt>(`receipt:${token}`);
      const status = token === 'expired' ? 'expired' : token === 'submitted' || receipt ? 'submitted' : 'pending';
      const details: InviteDetails = {
        token,
        status,
        candidate: { first_name: 'Priya', last_name: 'Sharma', email: 'priya.sharma@example.com', mobile: '9876543210' },
        company: { id: 7, name: 'Northwind Technologies' },
        hr_email: 'hr@northwind.example.com',
        checks: token === 'all' ? ALL_CHECKS : ['identity', 'address', 'education', 'employment', 'reference'],
        expires_at: '2026-12-20T23:59:59',
        draft: read<InviteDraft>(`draft:${token}`),
        receipt: receipt ?? (status === 'submitted' ? { reference: 'BGV-2026-004812', submitted_at: '2026-12-13T16:38:00' } : null),
      };
      return of(details).pipe(delay(350));
    });
  }

  options(_token: string, table: InviteRefTable, filters: Record<string, string | number> = {}): Observable<Ref[]> {
    let rows: Ref[];
    if (table === 'states') rows = STATES;
    else if (table === 'countries') rows = COUNTRIES;
    else rows = DISTRICTS[Number(filters['state_id'])] ?? [];
    const q = String(filters['search'] ?? '').trim().toLowerCase();
    return of(q ? rows.filter(r => r.name.toLowerCase().includes(q)) : rows).pipe(delay(150));
  }

  upload(_token: string, file: File): Observable<UploadEvent> {
    if (file.size > 10 * 1024 * 1024) return fail(422, `${file.name} is larger than 10 MB.`);
    if (!/^(image\/(jpeg|png)|application\/pdf)$/.test(file.type)) {
      return fail(422, `${file.name} isn’t accepted. Upload a JPG, PNG or PDF.`);
    }
    const steps = 8;
    const progress = timer(0, 120).pipe(
      take(steps),
      map((i): UploadEvent => ({ kind: 'progress', percent: Math.round(((i + 1) / steps) * 100) })),
    );
    const hex = Array.from({ length: 24 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    const done = of<UploadEvent>({
      kind: 'done',
      file: { path: `uploads/${hex}-${file.name}`, name: file.name, size: file.size, content_type: file.type },
    });
    return concat(progress, done);
  }

  saveDraft(token: string, draft: InviteDraft): Observable<InviteDraft> {
    return defer(() => {
      const saved = { ...draft, saved_at: localNow() };
      write(`draft:${token}`, saved);
      return of(saved).pipe(delay(250));
    });
  }

  submit(token: string, body: InviteSubmitBody): Observable<InviteReceipt> {
    return defer(() => {
      if (!body.consent.signature.trim()) return fail(422, 'Type your full name to sign.', { 'consent.signature': 'Type your full name to sign.' });
      const receipt: InviteReceipt = {
        reference: `BGV-2026-${String(Math.floor(Math.random() * 900000) + 100000)}`,
        submitted_at: localNow(),
      };
      write(`receipt:${token}`, receipt);
      localStorage.removeItem(KEY + `draft:${token}`);
      // So the submitted body can be inspected while the API doesn't exist yet.
      console.info('[stub] candidate invite submitted', body);
      return of(receipt).pipe(delay(900));
    });
  }
}

const KEY = 'bgv-invite-stub:';
const ALL_CHECKS: VerificationTypeKey[] = ['identity', 'address', 'icr', 'education', 'employment', 'reference', 'pcc', 'document'];

const STATES: Ref[] = [
  { id: 1, name: 'Delhi' },
  { id: 2, name: 'Gujarat' },
  { id: 3, name: 'Karnataka' },
  { id: 4, name: 'Maharashtra' },
  { id: 5, name: 'Tamil Nadu' },
  { id: 6, name: 'Telangana' },
  { id: 7, name: 'Uttar Pradesh' },
  { id: 8, name: 'West Bengal' },
];

const DISTRICTS: Record<number, Ref[]> = {
  1: [{ id: 101, name: 'New Delhi' }, { id: 102, name: 'South Delhi' }, { id: 103, name: 'North Delhi' }],
  2: [{ id: 201, name: 'Ahmedabad' }, { id: 202, name: 'Surat' }, { id: 203, name: 'Vadodara' }],
  3: [{ id: 301, name: 'Bengaluru Urban' }, { id: 302, name: 'Mysuru' }, { id: 303, name: 'Mangaluru' }],
  4: [{ id: 401, name: 'Mumbai City' }, { id: 402, name: 'Mumbai Suburban' }, { id: 403, name: 'Pune' }, { id: 404, name: 'Thane' }, { id: 405, name: 'Nagpur' }],
  5: [{ id: 501, name: 'Chennai' }, { id: 502, name: 'Coimbatore' }, { id: 503, name: 'Madurai' }],
  6: [{ id: 601, name: 'Hyderabad' }, { id: 602, name: 'Rangareddy' }, { id: 603, name: 'Warangal' }],
  7: [{ id: 701, name: 'Lucknow' }, { id: 702, name: 'Gautam Buddh Nagar' }, { id: 703, name: 'Kanpur Nagar' }],
  8: [{ id: 801, name: 'Kolkata' }, { id: 802, name: 'Howrah' }, { id: 803, name: 'Darjeeling' }],
};

const COUNTRIES: Ref[] = ['India', 'Australia', 'Canada', 'Germany', 'Singapore', 'United Arab Emirates', 'United Kingdom', 'United States'].map(
  (name, i) => ({ id: i + 1, name }),
);

function fail(status: number, message: string, errors: Record<string, string> = {}): Observable<never> {
  const error: ApiError = { status, message, errors };
  // `delay` doesn't hold back errors, so wait first, then fail.
  return timer(300).pipe(mergeMap(() => throwError(() => error)));
}

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(KEY + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(KEY + key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the stub just forgets.
  }
}

function localNow(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

/** Forgets saved answers and submissions: for one token, or for every demo link. */
export function resetStubData(token?: string): void {
  try {
    const keys = Object.keys(localStorage).filter(k =>
      token ? k === `${KEY}draft:${token}` || k === `${KEY}receipt:${token}` : k.startsWith(KEY),
    );
    keys.forEach(k => localStorage.removeItem(k));
  } catch {
    // Storage blocked: nothing to reset.
  }
}
