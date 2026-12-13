const isRef = (v: unknown): v is { id: number; name: string } =>
  !!v && typeof v === 'object' && 'id' in v && 'name' in v && !(v instanceof Date);

const pad = (n: number) => String(n).padStart(2, '0');

/** `Date` → the API's date format, `DD-MM-YYYY` (e.g. `30-08-1999`). */
export function toApiDate(d: Date): string {
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

/** The API's `DD-MM-YYYY` → local `Date`; null when empty or malformed. */
export function fromApiDate(value: unknown): Date | null {
  const m = typeof value === 'string' ? /^(\d{2})-(\d{2})-(\d{4})$/.exec(value) : null;
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : null;
}

/**
 * Shapes form values like the API expects: `{ country: {id,name} }` → `{ country_id: id }`,
 * dates → `DD-MM-YYYY`, empty strings → `null`. Nested plain objects (e.g. a company's
 * `registered_address`) are shaped the same way.
 */
export function toApiPayload(values: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (isRef(value)) out[`${key}_id`] = value.id;
    else if (value instanceof Date) out[key] = toApiDate(value);
    else if (value && typeof value === 'object' && !Array.isArray(value)) out[key] = toApiPayload(value as Record<string, unknown>);
    else out[key] = value === '' ? null : value;
  }
  return out;
}
