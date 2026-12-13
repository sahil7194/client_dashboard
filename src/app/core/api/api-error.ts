import { HttpErrorResponse } from '@angular/common/http';
import type { AbstractControl, FormGroup } from '@angular/forms';

import type { ApiError, ApiResponse } from './api.types';

const FALLBACK: Record<number, string> = {
  0: 'Can’t reach the server. Check your connection and try again.',
  401: 'Your session has expired. Sign in again.',
  403: 'Your account is inactive. Contact an administrator.',
  404: 'That record no longer exists.',
};

/** Turns anything thrown by an API call into an `ApiError`. */
export function toApiError(err: unknown): ApiError {
  if (err instanceof HttpErrorResponse) {
    // With no response (status 0) `error` is the browser's own error, e.g. "Failed to fetch".
    const body = (err.status === 0 ? {} : (err.error ?? {})) as Partial<ApiResponse<unknown>>;
    const message = typeof body.message === 'string' && body.message ? body.message : undefined;
    return {
      status: err.status,
      message: capitalise(message ?? FALLBACK[err.status] ?? 'Something went wrong. Try again.'),
      errors: body.errors ?? {},
    };
  }
  return { status: -1, message: 'Something went wrong. Try again.', errors: {} };
}

/**
 * Puts 422/409 field errors on the matching form controls as `{ server: message }`.
 * Returns the messages that matched no control, so the caller can show them elsewhere.
 */
export function applyServerErrors(form: FormGroup, errors: Record<string, string>): string[] {
  const unmatched: string[] = [];
  for (const [field, message] of Object.entries(errors)) {
    const control: AbstractControl | null = form.get(field) ?? form.get(field.replace(/_id$/, ''));
    const text = readable(field, message);
    if (control) {
      control.setErrors({ ...control.errors, server: text });
      control.markAsTouched();
    } else {
      unmatched.push(text);
    }
  }
  return unmatched;
}

/**
 * The API starts messages with the field path (`registered_address.pin_code must contain only digits`):
 * swap it for words (`Pin code must contain only digits`).
 */
function readable(field: string, message: string): string {
  const name = (field.split('.').pop() ?? field).replace(/_id$/, '').replace(/_/g, ' ');
  return capitalise(message.startsWith(field) ? name + message.slice(field.length) : message);
}

function capitalise(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/**
 * The `ApiError` behind a resource's `error()`. `rxResource` wraps values that aren't `Error`
 * instances (like `ApiError`) in an Error whose `cause` holds the original.
 */
export function resourceError(err: unknown): ApiError | undefined {
  if (!err) return undefined;
  const inner = err instanceof Error && err.cause ? err.cause : err;
  if (typeof inner === 'object' && inner && 'status' in inner && 'message' in inner) return inner as ApiError;
  return { status: -1, message: 'Something went wrong. Try again.', errors: {} };
}
