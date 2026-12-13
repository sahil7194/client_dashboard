import type { CheckStatus } from '../constants/check-status';
import { CHECK_TYPES, type CheckType } from '../constants/check-types';
import type { CheckRecord, Employee, EmployeeBody, Lot, Ref } from '../models';

/**
 * Stub data for demo mode: one client company, six lots and ~70 employees with checks
 * in every state. Generated from a fixed seed, so every visit shows the same data.
 * Employees added in the demo are kept in localStorage.
 */

const STORE_KEY = 'bgv.client.demo.added';

/** Rank order the API uses: the worst status of an employee's checks is their overall. */
export const RANKED: CheckStatus[] = ['not_started', 'cleared', 'closed', 'initiated', 'in_progress', 'on_hold', 'insufficient', 'discrepancy'];

export const STATUS_REFS: Ref[] = [
  { id: 1, name: 'Cleared' },
  { id: 2, name: 'Closed' },
  { id: 3, name: 'Initiated' },
  { id: 4, name: 'In progress' },
  { id: 5, name: 'On hold' },
  { id: 6, name: 'Insufficient' },
  { id: 7, name: 'Discrepancy' },
];
const REF_OF: Record<Exclude<CheckStatus, 'not_started'>, Ref> = {
  cleared: STATUS_REFS[0],
  closed: STATUS_REFS[1],
  initiated: STATUS_REFS[2],
  in_progress: STATUS_REFS[3],
  on_hold: STATUS_REFS[4],
  insufficient: STATUS_REFS[5],
  discrepancy: STATUS_REFS[6],
};

export const COMPANY: Ref = { id: 1, name: 'Acme Technologies' };

export const DEMO_USER = {
  id: 1,
  first_name: 'Priya',
  last_name: 'Sharma',
  email: 'priya.sharma@acme.example',
  mobile: '9876500011',
  is_active: true,
  level: null,
  company: COMPANY,
};

type LotSpec = { id: number; name: string; active: boolean; created: string; checks: CheckType[]; size: number; done: number };

/** `done` is how far along the lot is, 0–1: older lots are mostly cleared. */
const LOT_SPECS: LotSpec[] = [
  { id: 1, name: 'Campus hiring · Dec 2026', active: true, created: '2026-12-01T09:30:00', checks: ['identity', 'education', 'address', 'icr'], size: 18, done: 0.5 },
  { id: 2, name: 'Lateral hires · Q4 2026', active: true, created: '2026-10-14T11:00:00', checks: ['identity', 'employment', 'education', 'reference', 'pcc'], size: 14, done: 0.75 },
  { id: 3, name: 'Sales team · Pune', active: true, created: '2026-11-03T10:15:00', checks: ['identity', 'address', 'pcc'], size: 12, done: 0.7 },
  { id: 4, name: 'Leadership hires 2026', active: true, created: '2026-09-20T15:45:00', checks: ['identity', 'education', 'employment', 'reference', 'icr', 'pcc', 'document'], size: 6, done: 0.88 },
  { id: 5, name: 'Interns · Summer 2026', active: false, created: '2026-05-06T09:00:00', checks: ['identity', 'education'], size: 10, done: 1 },
  { id: 6, name: 'Support centre · Bengaluru', active: false, created: '2026-03-11T09:00:00', checks: ['identity', 'address', 'employment'], size: 9, done: 1 },
];

const FIRST = ['Aarav', 'Ananya', 'Rahul', 'Sneha', 'Vikram', 'Meera', 'Karan', 'Divya', 'Arjun', 'Priyanka', 'Rohit', 'Neha', 'Aditya', 'Isha', 'Siddharth', 'Kavya', 'Nikhil', 'Pooja', 'Varun', 'Riya', 'Manish', 'Tanvi', 'Harsh', 'Shreya', 'Yash', 'Aditi', 'Kunal', 'Nisha', 'Abhishek', 'Sanya'];
const LAST = ['Verma', 'Iyer', 'Nair', 'Joshi', 'Kulkarni', 'Rao', 'Mehta', 'Shah', 'Patel', 'Menon', 'Das', 'Gupta', 'Reddy', 'Kapoor', 'Bose', 'Pillai', 'Desai', 'Chopra', 'Malhotra', 'Banerjee'];
const COLLEGES = ['VIT University, Vellore', 'BITS Pilani', 'College of Engineering, Pune', 'Manipal Institute of Technology', 'Delhi University', 'Anna University, Chennai'];
const COURSES = ['B.Tech, Computer Science', 'B.E., Electronics', 'MBA, Marketing', 'B.Com', 'M.Tech, Data Science', 'BBA'];
const EMPLOYERS = ['Infosys', 'Wipro', 'TCS', 'Accenture', 'Zoho', 'Freshworks', 'Flipkart'];
const DESIGNATIONS = ['Software Engineer', 'Senior Analyst', 'Sales Executive', 'Team Lead', 'Product Manager', 'Support Specialist'];
const CITIES = ['Baner, Pune 411045', 'Indiranagar, Bengaluru 560038', 'Andheri East, Mumbai 400069', 'Gachibowli, Hyderabad 500032', 'Salt Lake, Kolkata 700091', 'Velachery, Chennai 600042'];

const REMARKS: Partial<Record<CheckStatus, Partial<Record<CheckType, string>>>> = {
  insufficient: {
    education: 'Degree certificate is missing. We have asked the candidate to upload it.',
    address: 'Address proof is not legible. Waiting for a clearer copy.',
    employment: 'Relieving letter not provided yet.',
    identity: 'Uploaded ID has expired. Waiting for a current document.',
    reference: 'Referee hasn’t responded after two attempts.',
    document: 'Back side of the document is missing.',
    pcc: 'Police station needs the candidate’s signed consent form.',
    icr: 'Father’s name is needed to complete the search.',
  },
  discrepancy: {
    employment: 'Last working date differs from the one given by 4 months.',
    education: 'University has no record of this roll number.',
    address: 'Candidate was not known at the given address.',
    identity: 'Name on the document doesn’t match the application.',
    reference: 'Referee did not confirm the reporting relationship.',
    document: 'Document number doesn’t match issuing authority records.',
    pcc: 'A record was found; details shared with your account manager.',
    icr: 'A civil case was found in the district court.',
  },
  in_progress: { address: 'Field visit booked for this week.', education: 'Request sent to the university.', employment: 'Waiting for the previous employer’s HR to respond.', pcc: 'Application submitted to the police station.' },
  on_hold: { employment: 'On hold at your request until the candidate resigns.' },
  cleared: {
    identity: 'Details match the issuing authority’s records.',
    education: 'Degree confirmed by the university.',
    address: 'Candidate confirmed living at the address.',
    employment: 'Dates and designation confirmed by HR.',
    icr: 'No records found in civil or criminal courts.',
    pcc: 'No police records found.',
    reference: 'Referee confirmed and gave positive feedback.',
    document: 'Document verified with the issuing authority.',
  },
};

/** Small deterministic PRNG so the demo looks the same on every load. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(r: () => number, list: readonly T[]): T {
  return list[Math.floor(r() * list.length)];
}

function addDays(iso: string, days: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 19);
}

/** A check status for a lot `done` fraction along. */
function rollStatus(r: () => number, done: number): CheckStatus {
  const x = r();
  if (done >= 1) return x < 0.9 ? 'cleared' : x < 0.95 ? 'closed' : 'discrepancy';
  if (x < done) return 'cleared';
  const y = r();
  if (y < 0.12) return 'not_started';
  if (y < 0.3) return 'initiated';
  if (y < 0.68) return 'in_progress';
  if (y < 0.74) return 'on_hold';
  if (y < 0.94) return 'insufficient';
  return 'discrepancy';
}

function fieldsFor(type: CheckType, r: () => number, e: Employee, started: string): Record<string, unknown> {
  switch (type) {
    case 'identity':
      return { document_type: pick(r, ['PAN card', 'Aadhaar', 'Passport']), doc_number: 'XXXX' + String(1000 + Math.floor(r() * 8999)), name: `${e.first_name} ${e.last_name}` };
    case 'education':
      return { college_name: pick(r, COLLEGES), course_name: pick(r, COURSES), passing_year: String(2014 + Math.floor(r() * 11)) };
    case 'address':
      return { current_address: pick(r, CITIES), verification_mode: pick(r, ['Physical visit', 'Digital']), duration_of_stay: `${1 + Math.floor(r() * 8)} years` };
    case 'employment':
      return { company_name: pick(r, EMPLOYERS), designation: pick(r, DESIGNATIONS), date_of_joining: addDays(started, -1400 - Math.floor(r() * 900)), date_of_leaving: addDays(started, -30 - Math.floor(r() * 60)) };
    case 'icr':
      return { jurisdiction: pick(r, ['Pune, Maharashtra', 'Bengaluru, Karnataka', 'Mumbai, Maharashtra', 'Hyderabad, Telangana']), records_searched: 'Civil and criminal' };
    case 'pcc':
      return { police_station: pick(r, ['Chatushrungi', 'Indiranagar', 'Andheri', 'Madhapur']) + ' Police Station' };
    case 'reference':
      return { reference_name: `${pick(r, FIRST)} ${pick(r, LAST)}`, relation: pick(r, ['Former manager', 'Colleague', 'Professor']) };
    case 'document':
      return { document_type: pick(r, ['Offer letter', 'Experience letter', 'Salary slip']), issuing_authority: pick(r, EMPLOYERS) };
  }
}

export interface DemoDb {
  lots: Lot[];
  employees: Employee[];
  /** Check records by type. */
  checks: Record<CheckType, CheckRecord[]>;
}

export function buildDemoDb(): DemoDb {
  const r = rng(20261213);
  const lots: Lot[] = LOT_SPECS.map(s => ({
    id: s.id,
    name: s.name,
    is_active: s.active,
    created_at: s.created,
    company: COMPANY,
    settings: { verifications: Object.fromEntries(s.checks.map(c => [`${c}_verification`, { count: 1 }])) },
  }));
  const employees: Employee[] = [];
  const checks = Object.fromEntries(CHECK_TYPES.map(t => [t.key, [] as CheckRecord[]])) as DemoDb['checks'];
  let recordId = 1;
  const used = new Set<string>();

  for (const spec of LOT_SPECS) {
    for (let i = 0; i < spec.size; i++) {
      let first = pick(r, FIRST);
      let last = pick(r, LAST);
      while (used.has(first + last)) {
        first = pick(r, FIRST);
        last = pick(r, LAST);
      }
      used.add(first + last);
      const id = employees.length + 1;
      const created = addDays(spec.created, Math.floor(r() * 6));
      const e: Employee = {
        id,
        first_name: first,
        last_name: last,
        email: `${first}.${last}@example.com`.toLowerCase(),
        mobile: '9' + String(Math.floor(100000000 + r() * 899999999)),
        gender: FIRST.indexOf(first) % 2 ? 'female' : 'male',
        date_of_birth: `${String(1 + Math.floor(r() * 27)).padStart(2, '0')}-${String(1 + Math.floor(r() * 12)).padStart(2, '0')}-${1985 + Math.floor(r() * 18)}`,
        is_active: true,
        company: COMPANY,
        lot: { id: spec.id, name: spec.name },
        created_at: created,
      };
      employees.push(e);

      // The newest joiners in each active lot haven't filled in their details yet: no checks.
      if (spec.active && i >= spec.size - Math.ceil(spec.size / 6)) continue;
      for (const type of spec.checks) {
        const status = rollStatus(r, spec.done);
        if (status === 'not_started') continue;
        const started = addDays(created, 1 + Math.floor(r() * 3));
        checks[type].push({
          id: recordId++,
          verification_status: REF_OF[status],
          employee: { id, name: `${first} ${last}` },
          client_review: REMARKS[status]?.[type] ?? null,
          initiated_at: status === 'initiated' ? null : started,
          created_at: started,
          updated_at: addDays(started, Math.floor(r() * 8)),
          ...fieldsFor(type, r, e, started),
          internal_notes: 'Internal only',
        });
      }
    }
  }

  for (const e of readAdded()) employees.push(e);
  return { lots, employees, checks };
}

export function statusKey(ref: Ref | null | undefined): CheckStatus {
  const k = (ref?.name ?? '').toLowerCase().replace(/\s+/g, '_') as CheckStatus;
  return RANKED.includes(k) ? k : 'not_started';
}

export function newEmployee(db: DemoDb, body: EmployeeBody): Employee {
  const lot = db.lots.find(l => l.id === body.lot_id);
  const e: Employee = {
    id: Math.max(0, ...db.employees.map(x => x.id)) + 1,
    first_name: body.first_name,
    last_name: body.last_name,
    email: body.email,
    mobile: body.mobile,
    gender: body.gender,
    date_of_birth: body.date_of_birth,
    is_active: true,
    company: COMPANY,
    lot: lot ? { id: lot.id, name: lot.name } : null,
    created_at: new Date().toISOString().slice(0, 19),
  };
  db.employees.push(e);
  localStorage.setItem(STORE_KEY, JSON.stringify([...readAdded(), e]));
  return e;
}

function readAdded(): Employee[] {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) ?? '[]');
  } catch {
    return [];
  }
}

/** Removes employees added in the demo and sent invites (the "Reset demo" link). */
export function resetDemo(): void {
  for (const k of Object.keys(localStorage)) if (k.startsWith('bgv.client.') && !k.includes('access_token') && !k.includes('expires_at')) localStorage.removeItem(k);
}

/**
 * Invite state for the demo's first visit: everyone whose checks have started was invited
 * when they joined; a few new joiners haven't been, and one invite bounced.
 */
export function demoInvites(): Record<number, { status: 'sent' | 'failed'; last_sent_at: string; last_sent_by: string; send_count: number; error: string | null }> {
  const d = buildDemoDb();
  const started = new Set(CHECK_TYPES.flatMap(t => d.checks[t.key].map(r => r.employee.id)));
  const out: ReturnType<typeof demoInvites> = {};
  let bounced = false;
  for (const e of d.employees) {
    const sentAt = addDays(e.created_at ?? '2026-12-01T10:00:00', 0);
    if (started.has(e.id)) out[e.id] = { status: 'sent', last_sent_at: sentAt, last_sent_by: 'Priya Sharma', send_count: 1, error: null };
    else if (!bounced && e.lot?.id === 1) {
      bounced = true;
      out[e.id] = { status: 'failed', last_sent_at: sentAt, last_sent_by: 'Priya Sharma', send_count: 1, error: 'Mailbox not found (bounced)' };
    }
  }
  return out;
}
