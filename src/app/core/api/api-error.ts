import { HttpErrorResponse } from '@angular/common/http';
import type { AbstractControl, FormGroup } from '@angular/forms';

import type { ApiError, ApiResponse } from './api.types';

const FALLBACK: Record<number, string> = {
  0: 'Can’t reach the server. Check your connection and try again.',
  404: 'This invite link is not valid. Check the link in your email.',
  410: 'This invite link has expired. Ask your HR contact for a new one.',
};

/** Turns anything thrown by an API call into an `ApiError` (same as the BGV console). */
export function toApiError(err: unknown): ApiError {
  if (err instanceof HttpErrorResponse) {
    const body = (err.status === 0 ? {} : (err.error ?? {})) as Partial<ApiResponse<unknown>>;
    const message = typeof body.message === 'string' && body.message ? body.message : undefined;
    return {
      status: err.status,
      message: capitalise(message ?? FALLBACK[err.status] ?? 'Something went wrong. Try again.'),
      errors: body.errors ?? {},
    };
  }
  if (isApiError(err)) return err;
  return { status: -1, message: 'Something went wrong. Try again.', errors: {} };
}

export function isApiError(err: unknown): err is ApiError {
  return !!err && typeof err === 'object' && 'status' in err && 'message' in err && 'errors' in err;
}

/**
 * Puts 422 field errors on the matching controls as `{ server: message }`.
 * Returns the messages that matched no control.
 */
export function applyServerErrors(form: FormGroup, errors: Record<string, string>): string[] {
  const unmatched: string[] = [];
  for (const [field, message] of Object.entries(errors)) {
    const control: AbstractControl | null = form.get(field) ?? form.get(field.replace(/_id$/, ''));
    const name = (field.split('.').pop() ?? field).replace(/_id$/, '').replace(/_/g, ' ');
    const text = capitalise(message.startsWith(field) ? name + message.slice(field.length) : message);
    if (control) {
      control.setErrors({ ...control.errors, server: text });
      control.markAsTouched();
    } else {
      unmatched.push(text);
    }
  }
  return unmatched;
}

function capitalise(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}
