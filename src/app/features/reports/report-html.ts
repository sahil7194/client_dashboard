import { CHECK_STATUS_LABELS, type CheckStatus } from '@/core/constants/check-status';
import { checkType, type CheckType } from '@/core/constants/check-types';
import { type CheckRecord, type Employee, fullName } from '@/core/models';
import { fmtDate, htmlTable, xml } from '@/core/services/export';

export interface ReportCheck {
  type: CheckType;
  record: CheckRecord;
}

/**
 * Columns a client may see on a check record. Internal notes, QA, vendor, price and file
 * columns are for the verification team only and never shown.
 */
const HIDDEN = /^(id|employee|verification_status|client_review|initiated_at|created_at|updated_at|deleted_at)$|internal|qa_|vendor|price|_file$|attachments|_id$|sent_on/;

export function visibleFields(r: CheckRecord): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  for (const [k, v] of Object.entries(r)) {
    if (HIDDEN.test(k) || v === null || v === undefined || v === '' || typeof v === 'object' || typeof v === 'boolean') continue;
    const s = String(v);
    const value = /(_on|_at|_date|^date_)/.test(k) && /^\d{4}-\d{2}-\d{2}/.test(s) ? fmtDate(s) : s;
    out.push({ label: humanize(k), value: value.length > 160 ? value.slice(0, 157) + '…' : value });
  }
  return out.slice(0, 8);
}

function humanize(k: string): string {
  const s = k.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** One employee's report page (one `.page` block, so several can be printed together). */
export function employeeReportHtml(e: Employee, checks: ReportCheck[], overall: CheckStatus | null): string {
  const today = fmtDate(new Date().toISOString());
  const rows = checks.map(c => [
    checkType(c.type).label,
    c.record.verification_status?.name ?? '—',
    fmtDate(c.record.initiated_at ?? c.record.created_at),
    c.record.client_review ?? '',
  ]);
  const details = checks
    .map(c => {
      const f = visibleFields(c.record);
      if (!f.length) return '';
      return `<h2>${xml(checkType(c.type).label)}</h2>${htmlTable(['Field', 'Value'], f.map(x => [x.label, x.value]))}`;
    })
    .join('');
  return `<section class="page">
    <div class="head"><div><h1>Background verification report</h1><div class="muted">${xml(fullName(e))} · ${xml(e.email)}</div></div>
    <div style="text-align:right"><div class="pill">${xml(overall ? CHECK_STATUS_LABELS[overall] : 'Not started')}</div><div class="muted" style="margin-top:4px">Generated ${xml(today)}</div></div></div>
    <table><tbody>
      <tr><th style="width:25%">Company</th><td>${xml(e.company?.name)}</td><th style="width:25%">Lot</th><td>${xml(e.lot?.name ?? '—')}</td></tr>
      <tr><th>Mobile</th><td>${xml(e.mobile ?? '—')}</td><th>Date of birth</th><td>${xml(e.date_of_birth ? fmtDate(e.date_of_birth) : '—')}</td></tr>
    </tbody></table>
    <h2>Summary</h2>
    ${rows.length ? htmlTable(['Check', 'Status', 'Started', 'Remarks'], rows) : '<p class="muted">No checks have started yet.</p>'}
    ${details}
  </section>`;
}
