/**
 * Report files built in the browser from API data. The API has no report endpoints yet,
 * so spreadsheets are generated here and PDFs go through the browser's print dialog.
 */

export type Cell = string | number | null | undefined;

export interface Sheet {
  /** File name without extension. */
  name: string;
  title: string;
  header: string[];
  rows: Cell[][];
}

export function downloadCsv(sheet: Sheet): void {
  const esc = (v: Cell) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const text = [sheet.header, ...sheet.rows].map(r => r.map(esc).join(',')).join('\r\n');
  save(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }), `${slug(sheet.name)}.csv`);
}

/** An Excel workbook (SpreadsheetML 2003), which Excel, Numbers and LibreOffice open. */
export function downloadExcel(sheet: Sheet): void {
  const cell = (v: Cell, style = '') => {
    const num = typeof v === 'number';
    return `<Cell${style}><Data ss:Type="${num ? 'Number' : 'String'}">${xml(v)}</Data></Cell>`;
  };
  const rows = [
    `<Row>${sheet.header.map(h => cell(h, ' ss:StyleID="h"')).join('')}</Row>`,
    ...sheet.rows.map(r => `<Row>${r.map(v => cell(v)).join('')}</Row>`),
  ].join('');
  const doc = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#E9F2FF" ss:Pattern="Solid"/></Style></Styles>
<Worksheet ss:Name="${xml(sheet.title.slice(0, 31))}"><Table>${rows}</Table></Worksheet>
</Workbook>`;
  save(new Blob([doc], { type: 'application/vnd.ms-excel' }), `${slug(sheet.name)}.xls`);
}

/** Opens a print-ready page of the given HTML body; the user saves it as PDF from the print dialog. */
export function printHtml(title: string, body: string): boolean {
  const w = window.open('', '_blank', 'width=960,height=1200');
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${xml(title)}</title>
<style>
  *{box-sizing:border-box} body{font-family:Inter,system-ui,sans-serif;color:#172b4d;margin:32px;font-size:12px}
  h1{font-size:20px;margin:0 0 4px} h2{font-size:14px;margin:20px 0 8px} .muted{color:#5e6c84}
  table{width:100%;border-collapse:collapse;margin-top:8px} th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #e4e8f0;vertical-align:top}
  th{background:#f4f6fb;font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:#5e6c84}
  .page{page-break-after:always} .page:last-child{page-break-after:auto}
  .head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #0065ff;padding-bottom:10px;margin-bottom:12px}
  .pill{display:inline-block;padding:1px 8px;border-radius:99px;background:#f4f5f7;font-weight:600;font-size:11px}
</style></head><body>${body}<script>window.onload=()=>setTimeout(()=>window.print(),250)<\/script></body></html>`);
  w.document.close();
  return true;
}

export function htmlTable(header: string[], rows: Cell[][]): string {
  return `<table><thead><tr>${header.map(h => `<th>${xml(h)}</th>`).join('')}</tr></thead><tbody>${rows
    .map(r => `<tr>${r.map(v => `<td>${xml(v)}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;
}

export function xml(v: Cell): string {
  return (v === null || v === undefined ? '' : String(v))
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slug(s: string): string {
  return s.replace(/[^\w.-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'report';
}

function save(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** `2026-12-05T10:00:00` or `05-12-2026` → `05 Dec 2026`. */
export function fmtDate(v: string | null | undefined): string {
  if (!v) return '—';
  const dmy = /^(\d{2})-(\d{2})-(\d{4})$/.exec(v);
  const d = dmy ? new Date(+dmy[3], +dmy[2] - 1, +dmy[1]) : new Date(v);
  if (isNaN(d.getTime())) return v;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fmtDateTime(v: string | null | undefined): string {
  if (!v) return '—';
  const d = new Date(v);
  if (isNaN(d.getTime())) return v;
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}
