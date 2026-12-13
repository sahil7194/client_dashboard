import type { CheckType } from './constants/check-types';
import type { CheckStatus } from './constants/check-status';

/** `{ id, name }` references the API returns for every *_id relation. */
export interface Ref {
  id: number;
  name: string;
}

export interface Employee {
  id: number;
  first_name: string;
  last_name: string | null;
  gender: string | null;
  /** `DD-MM-YYYY`. */
  date_of_birth: string | null;
  email: string;
  mobile: string | null;
  is_active: boolean;
  company: Ref;
  lot: Ref | null;
  created_at?: string;
}

/** `POST /api/employees` body. */
export interface EmployeeBody {
  first_name: string;
  last_name: string | null;
  email: string;
  mobile: string | null;
  gender: string | null;
  /** `DD-MM-YYYY`. */
  date_of_birth: string | null;
  company_id: number;
  lot_id: number;
  is_active: boolean;
}

/** One check's line in a lot's `settings.verifications`, keyed `<type>_verification`. */
export interface LotCheckSetting {
  count?: number;
  price?: number | null;
}

/** `GET /api/lots/:id`. */
export interface Lot {
  id: number;
  name: string;
  is_active: boolean;
  created_at: string;
  company: Ref | null;
  settings?: { verifications?: Partial<Record<`${CheckType}_verification`, LotCheckSetting>> } | null;
}

/** One row of `GET /api/lots/stats`: a lot with its employees' overall status counts. */
export interface LotStats {
  id: number;
  name: string;
  is_active: boolean;
  created_at: string;
  employees: number;
  overall: Record<CheckStatus, number>;
}

/** `GET /api/verification-summary`. */
export interface VerificationSummary {
  employees: number;
  overall: Record<CheckStatus, number>;
  items: {
    employee_id: number;
    overall: CheckStatus;
    checks: Partial<Record<CheckType, CheckStatus>>;
  }[];
}

/** `GET /api/dashboard`. */
export interface DashboardSummary {
  employees: number;
  companies: number;
  initiated: number;
  in_progress: number;
  insufficient: number;
  cleared: number;
  discrepancies: number;
  by_type: { type: CheckType; cleared: number; total: number }[];
}

/** One verification record of any type, with the fields every type shares. */
export interface CheckRecord {
  id: number;
  verification_status: Ref;
  employee: Ref;
  client_review: string | null;
  /** `YYYY-MM-DDTHH:MM:SS`, or null when not initiated yet. */
  initiated_at: string | null;
  created_at: string;
  updated_at: string;
  [column: string]: unknown;
}

/** One row of `GET /api/verifications/recent`. */
export interface RecentCheck {
  id: number;
  type: CheckType;
  verification_status: Ref;
  client_review: string | null;
  initiated_at: string | null;
  employee: { id: number; first_name: string; last_name: string | null; company: Ref; lot: Ref | null };
}

export function fullName(e: { first_name: string; last_name?: string | null }): string {
  return [e.first_name, e.last_name].filter(Boolean).join(' ');
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map(p => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

const AVATARS = [
  'bg-[#e9f2ff] text-[#0052cc]',
  'bg-[#eae6ff] text-[#403294]',
  'bg-[#e3fcef] text-[#006644]',
  'bg-[#fff4e0] text-[#974f0c]',
  'bg-[#e6fcff] text-[#00687a]',
  'bg-[#ffecf6] text-[#ae2e6b]',
];

/** A stable avatar tint per id. */
export function avatarClass(id: number): string {
  return AVATARS[Math.abs(id) % AVATARS.length];
}
