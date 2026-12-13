import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';

import { APP_ENV } from '../../environments/app-env.token';
import { resetStubData } from '../core/invite/invite-stub';
import { Brand } from './invite/ui/brand';

/** No token in the URL. In demo mode, lists sample links for each state. */
@Component({
  selector: 'app-home',
  imports: [RouterLink, NgIcon, Brand],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-dvh flex-col">
      <div class="px-5 pt-5 md:px-8"><app-brand /></div>
      <main class="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center px-5 py-10 text-center">
        <span class="flex size-16 items-center justify-center rounded-2xl bg-accent text-primary"><ng-icon name="lucideMail" class="size-8" /></span>
        <h1 class="m-0 mt-5 text-2xl font-extrabold tracking-tight text-navy">Open the link from your email</h1>
        <p class="m-0 mt-2 text-base text-muted-foreground">Your background verification form has its own link. You’ll find it in the invite your employer sent you.</p>

        @if (stub) {
          <section class="mt-8 w-full rounded-2xl border border-dashed border-input bg-white p-4 text-start">
            <div class="flex items-center justify-between gap-2">
              <p class="m-0 text-xs font-bold tracking-wider text-muted-foreground uppercase">Demo links · sample data</p>
              <button type="button" class="btn btn-ghost h-8 px-2.5 text-xs" (click)="reset()">
                <ng-icon name="lucideRefreshCw" class="size-3.5" />{{ cleared() ? 'Reset done' : 'Reset demo' }}
              </button>
            </div>
            <ul class="m-0 mt-2 flex list-none flex-col gap-1 p-0">
              @for (d of demos; track d.token) {
                <li>
                  <a class="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-muted" [routerLink]="['/invite', d.token]">
                    <code class="font-mono text-[13px] font-semibold text-accent-foreground">/invite/{{ d.token }}</code>
                    <span class="text-muted-foreground">{{ d.text }}</span>
                  </a>
                </li>
              }
            </ul>
          </section>
        }
      </main>
    </div>
  `,
})
export class Home {
  readonly stub = inject(APP_ENV).useStubApi;
  readonly cleared = signal(false);

  /** Clears saved answers and submissions for every demo link. */
  reset(): void {
    resetStubData();
    this.cleared.set(true);
  }
  readonly demos = [
    { token: 'demo', text: '5 checks' },
    { token: 'all', text: 'all 8 checks' },
    { token: 'submitted', text: 'already submitted' },
    { token: 'expired', text: 'expired link' },
    { token: 'invalid', text: 'unknown link' },
  ];
}
