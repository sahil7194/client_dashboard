/** An employee's status on one check (worst of its records), or overall (worst of their checks). */
export type CheckStatus =
  | 'not_started'
  | 'cleared'
  | 'closed'
  | 'initiated'
  | 'in_progress'
  | 'on_hold'
  | 'insufficient'
  | 'discrepancy';

export const CHECK_STATUS_LABELS: Record<CheckStatus, string> = {
  not_started: 'Not started',
  cleared: 'Cleared',
  closed: 'Closed',
  initiated: 'Initiated',
  in_progress: 'In progress',
  on_hold: 'On hold',
  insufficient: 'Insufficient',
  discrepancy: 'Discrepancy',
};

/** Pill colours, keyed by status label in lower case so API status names map too. */
const CHIP: Record<string, string> = {
  'not started': 'bg-[#f4f5f7] text-[#5e6c84]',
  initiated: 'bg-[#f4f5f7] text-[#42526e]',
  'in progress': 'bg-[#deebff] text-[#0747a6]',
  'on hold': 'bg-[#eae6ff] text-[#403294]',
  cleared: 'bg-[#e3fcef] text-[#006644]',
  closed: 'bg-[#ebecf0] text-[#42526e]',
  insufficient: 'bg-[#fff7e6] text-[#974f0c]',
  discrepancy: 'bg-[#ffebe6] text-[#bf2600]',
  active: 'bg-[#e3fcef] text-[#006644]',
  inactive: 'bg-[#f4f5f7] text-[#42526e]',
  'not sent': 'bg-[#f4f5f7] text-[#42526e]',
  sending: 'bg-[#fff7e6] text-[#974f0c]',
  sent: 'bg-[#e3fcef] text-[#006644]',
  failed: 'bg-[#ffebe6] text-[#bf2600]',
  preparing: 'bg-[#fff7e6] text-[#974f0c]',
};

export function chipClass(label: string | null | undefined): string {
  return CHIP[(label ?? '').trim().toLowerCase()] ?? CHIP['initiated'];
}

/** Dot colour per check status, for the per-check columns. */
export const STATUS_DOT: Record<CheckStatus, string> = {
  not_started: 'border-[1.5px] border-[#c1c7d0] bg-white',
  initiated: 'bg-[#97a0af]',
  in_progress: 'bg-[#0065ff]',
  on_hold: 'bg-[#6554c0]',
  insufficient: 'bg-[#ff991f]',
  discrepancy: 'bg-[#de350b]',
  cleared: 'bg-[#36b37e]',
  closed: 'bg-[#505f79]',
};

/** Statuses grouped the way the client sees them. */
export function bucket(s: CheckStatus): 'not_started' | 'progress' | 'attention' | 'cleared' {
  if (s === 'not_started') return 'not_started';
  if (s === 'cleared' || s === 'closed') return 'cleared';
  if (s === 'insufficient' || s === 'discrepancy') return 'attention';
  return 'progress';
}

export function emptyCounts(): Record<CheckStatus, number> {
  return { not_started: 0, cleared: 0, closed: 0, initiated: 0, in_progress: 0, on_hold: 0, insufficient: 0, discrepancy: 0 };
}

/** Cleared, in progress and needing attention, from a status → count map. */
export function groupCounts(o: Partial<Record<CheckStatus, number>> | null | undefined) {
  const n = (k: CheckStatus) => o?.[k] ?? 0;
  return {
    notStarted: n('not_started'),
    cleared: n('cleared') + n('closed'),
    progress: n('initiated') + n('in_progress') + n('on_hold'),
    attention: n('insufficient') + n('discrepancy'),
  };
}
