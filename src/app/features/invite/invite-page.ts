import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import type { Subscription } from 'rxjs';

import { isApiError } from '@/core/api/api-error';
import { InviteApi } from '@/core/invite/invite-api';
import { InviteFlow } from '@/core/invite/invite-flow';
import { FormView } from './form-view';
import { Done } from './screens/done';
import { Problem, type ProblemKind } from './screens/problem';
import { Welcome } from './screens/welcome';

/** `/invite/:token`: loads the invite, then shows welcome → stepper → done. */
@Component({
  selector: 'app-invite-page',
  imports: [NgIcon, Welcome, FormView, Done, Problem],
  providers: [InviteFlow],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (problem(); as p) {
      <app-problem [kind]="p" [hrEmail]="flow.invite()?.hr_email ?? null" (retry)="load()" />
    } @else if (!flow.invite()) {
      <div class="flex min-h-dvh flex-col items-center justify-center gap-3 text-muted-foreground" role="status">
        <span class="flex size-12 items-center justify-center rounded-[14px] bg-primary text-white shadow-[0_6px_16px_rgba(0,101,255,0.3)]">
          <ng-icon name="lucideShieldCheck" class="size-6" />
        </span>
        <span class="flex items-center gap-2 text-sm"><ng-icon name="lucideLoaderCircle" class="size-4 animate-spin" />Opening your invite…</span>
      </div>
    } @else {
      @switch (flow.view()) {
        @case ('welcome') { <app-welcome /> }
        @case ('form') { <app-form-view /> }
        @case ('done') { <app-done /> }
      }
    }
  `,
})
export class InvitePage {
  /** Route param, bound by withComponentInputBinding. */
  readonly token = input.required<string>();

  readonly flow = inject(InviteFlow);
  private readonly api = inject(InviteApi);
  readonly problem = signal<ProblemKind | null>(null);
  private sub?: Subscription;

  constructor() {
    effect(() => {
      this.token();
      untracked(() => this.load());
    });
    inject(DestroyRef).onDestroy(() => this.sub?.unsubscribe());
  }

  load(): void {
    this.sub?.unsubscribe();
    this.problem.set(null);
    this.sub = this.api.get(this.token()).subscribe({
      next: invite => {
        this.flow.init(invite);
        if (invite.status === 'expired') this.problem.set('expired');
      },
      error: err => {
        const status = isApiError(err) ? err.status : 0;
        this.problem.set(status === 410 ? 'expired' : status === 404 || status === 403 ? 'invalid' : 'offline');
      },
    });
  }
}
