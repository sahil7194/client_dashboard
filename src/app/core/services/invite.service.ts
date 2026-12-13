import { inject, Injectable, signal } from '@angular/core';
import { delay, map, type Observable, of } from 'rxjs';

import { AuthService } from '../auth/auth.service';
import { demoInvites } from '../demo/demo-data';
import type { Employee } from '../models';

import { environment } from '../../../environments/environment';

/** State of the latest invite to a candidate. `sending` means queued, not delivered yet. */
export type InviteStatus = 'not_sent' | 'sending' | 'sent' | 'failed';

export const INVITE_LABELS: Record<InviteStatus, string> = {
  not_sent: 'Not sent',
  sending: 'Sending',
  sent: 'Sent',
  failed: 'Failed',
};

export interface InviteState {
  status: InviteStatus;
  /** ISO time of the last send, or null. */
  last_sent_at: string | null;
  last_sent_by: string | null;
  send_count: number;
  /** Why the last send failed, e.g. a bounce. */
  error: string | null;
}

const KEY = 'bgv.client.invites';
const NOT_SENT: InviteState = { status: 'not_sent', last_sent_at: null, last_sent_by: null, send_count: 0, error: null };

/**
 * Candidate invite emails.
 *
 * Stub: the API has no invite endpoints yet (the admin console fakes them too). Planned:
 * - `GET  /api/candidate-invites?lot_id=&status=`  invite state per employee
 * - `POST /api/candidate-invites/send`             `{ employee_ids }` → updated states
 * Until then the state of each employee's invite is kept in this browser, so sends
 * survive a reload but are not shared with other users. Nothing is emailed.
 */
@Injectable({ providedIn: 'root' })
export class InviteService {
  private readonly auth = inject(AuthService);
  private readonly states = signal<Record<number, InviteState>>(read());

  /** The invite state of an employee. */
  stateOf(employeeId: number): InviteState {
    return this.states()[employeeId] ?? NOT_SENT;
  }

  /** How many of these employees have not been sent an invite. */
  notSent(employees: Pick<Employee, 'id'>[]): number {
    return employees.filter(e => this.stateOf(e.id).status === 'not_sent').length;
  }

  send(employees: Pick<Employee, 'id' | 'email'>[]): Observable<InviteState[]> {
    const by = this.auth.profile()?.name ?? 'You';
    this.update(employees.map(e => [e.id, { ...this.stateOf(e.id), status: 'sending', error: null }]));
    return of(null).pipe(
      delay(800),
      map(() => {
        const now = new Date().toISOString();
        const next = employees.map(e => {
          const prev = this.stateOf(e.id);
          const valid = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e.email);
          const state: InviteState = {
            status: valid ? 'sent' : 'failed',
            last_sent_at: now,
            last_sent_by: by,
            send_count: prev.send_count + 1,
            error: valid ? null : 'Email address is not valid',
          };
          return [e.id, state] as const;
        });
        this.update(next);
        return next.map(([, s]) => s);
      }),
    );
  }

  private update(entries: (readonly [number, InviteState])[]): void {
    this.states.update(all => {
      const next = { ...all };
      for (const [id, s] of entries) next[id] = s;
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }
}

function read(): Record<number, InviteState> {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === null && environment.demo) return demoInvites();
    return JSON.parse(stored ?? '{}');
  } catch {
    return {};
  }
}
