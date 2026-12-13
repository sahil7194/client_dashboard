import { FormControl, FormGroup, type ValidatorFn, Validators } from '@angular/forms';

import type { Ref } from '../models';
import type { InviteField } from './invite-fields';
import { uploadName } from './upload-name';

/** A form built from field definitions: one control per field key. */
export type FieldGroup = FormGroup<Record<string, FormControl<unknown>>>;

/** A control for each field, filled from `values` (a saved draft) where given. */
export function buildGroup(fields: InviteField[], values: Record<string, unknown> = {}): FieldGroup {
  const controls: Record<string, FormControl<unknown>> = {};
  for (const f of fields) {
    const initial = f.key in values ? values[f.key] : f.kind === 'files' ? [] : f.kind === 'ref' ? null : '';
    controls[f.key] = new FormControl<unknown>({ value: initial, disabled: !!f.readonly }, validatorsFor(f));
  }
  return new FormGroup(controls);
}

function validatorsFor(f: InviteField): ValidatorFn[] {
  const out: ValidatorFn[] = [];
  if (f.required) out.push(f.kind === 'files' ? nonEmptyArray : requiredTrimmed);
  if (f.kind === 'email') out.push(Validators.email);
  if (f.pattern) {
    const { regex, message } = f.pattern;
    out.push(c => {
      const v = String(c.value ?? '').trim();
      return !v || regex.test(v) ? null : { pattern: message };
    });
  }
  if (f.kind === 'date') out.push(pastOrSensibleDate);
  return out;
}

const requiredTrimmed: ValidatorFn = c =>
  c.value === null || c.value === undefined || String(c.value).trim() === '' ? { required: true } : null;

const nonEmptyArray: ValidatorFn = c => (Array.isArray(c.value) && c.value.length ? null : { required: true });

/** Native date inputs give `YYYY-MM-DD`; refuse years a typo would produce. */
const pastOrSensibleDate: ValidatorFn = c => {
  const v = String(c.value ?? '');
  if (!v) return null;
  const year = Number(v.slice(0, 4));
  return year >= 1900 && year <= 2100 ? null : { date: 'Enter a real date.' };
};

/** The message to show for a control's first error. */
export function errorText(f: InviteField, errors: Record<string, unknown> | null): string | null {
  if (!errors) return null;
  if (errors['server']) return String(errors['server']);
  if (errors['required']) {
    if (f.kind === 'file' || f.kind === 'files') return `Upload your ${f.label.toLowerCase()}.`;
    if (f.kind === 'select' || f.kind === 'ref') return `Choose ${article(f.label)}.`;
    return `Enter your ${f.label.replace(/ \*$/, '').toLowerCase()}.`;
  }
  if (errors['email']) return 'Enter an email address like name@example.com.';
  if (errors['pattern']) return String(errors['pattern']);
  if (errors['date']) return String(errors['date']);
  return 'Check this field.';
}

function article(label: string): string {
  const l = label.toLowerCase().replace(/\?$/, '');
  if (l.startsWith('which')) return 'one';
  return /^[aeiou]/.test(l) ? `an ${l}` : `a ${l}`;
}

// ---- dates ---------------------------------------------------------------

/** `YYYY-MM-DD` (date input) → `DD-MM-YYYY` (API). */
export function toApiDate(v: unknown): string | null {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null;
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

/** `YYYY-MM-DD` → `14 Aug 1996`, for the review page. */
export function displayDate(v: unknown): string {
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null;
  if (!m) return '';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}`;
}

/** `YYYY-MM-DDTHH:MM:SS` → `20 Dec 2026`. */
export function displayDateTime(v: string | null | undefined, withTime = false): string {
  if (!v) return '';
  const day = displayDate(v.slice(0, 10));
  if (!withTime) return day;
  const [h, min] = v.slice(11, 16).split(':').map(Number);
  const suffix = h >= 12 ? 'pm' : 'am';
  return `${day}, ${h % 12 || 12}:${String(min).padStart(2, '0')} ${suffix}`;
}

// ---- payload -------------------------------------------------------------

/**
 * One record's body, shaped like the console's save body: refs as `<key>_id`,
 * dates as `DD-MM-YYYY`, files as upload paths, numbers as numbers, blanks as null.
 */
export function toBody(fields: InviteField[], raw: Record<string, unknown>): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const f of fields) {
    const v = raw[f.key];
    switch (f.kind) {
      case 'ref':
        body[`${f.key}_id`] = (v as Ref | null)?.id ?? null;
        break;
      case 'date':
        body[f.key] = toApiDate(v);
        break;
      case 'files':
        body[f.key] = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
        break;
      case 'number': {
        const s = String(v ?? '').trim();
        body[f.key] = s === '' || isNaN(Number(s)) ? null : Number(s);
        break;
      }
      case 'tel': {
        const s = String(v ?? '').replace(/[\s-]/g, '').replace(/^\+91/, '');
        body[f.key] = s || null;
        break;
      }
      default: {
        const s = String(v ?? '').trim();
        body[f.key] = s || null;
      }
    }
  }
  return body;
}

/** A value as the candidate should read it back on the review page. */
export function displayValue(f: InviteField, v: unknown): string {
  switch (f.kind) {
    case 'ref':
      return (v as Ref | null)?.name ?? '';
    case 'date':
      return displayDate(v);
    case 'file':
      return typeof v === 'string' && v ? uploadName(v) : '';
    case 'files':
      return Array.isArray(v) ? v.map(x => uploadName(String(x))).join(', ') : '';
    case 'tel': {
      const s = String(v ?? '').trim();
      return s ? `+91 ${s.replace(/^\+91\s?/, '')}` : '';
    }
    default:
      return String(v ?? '').trim();
  }
}

/** Local time as the API writes it: `YYYY-MM-DDTHH:MM:SS`. */
export function localNow(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}
