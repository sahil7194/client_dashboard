import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

import { APP_ENV } from '../../../../environments/app-env.token';
import { displayDateTime } from '@/core/invite/invite-form';
import { resetStubData } from '@/core/invite/invite-stub';
import { InviteFlow } from '@/core/invite/invite-flow';
import { Brand } from '../ui/brand';

/** After submitting (or revisiting a submitted invite). */
@Component({
  selector: 'app-done',
  imports: [NgIcon, Brand],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-h-dvh bg-gradient-to-b from-[#e9f2ff] via-background to-background' },
  template: `
    <div class="mx-auto flex max-w-[640px] flex-col items-center px-5 pt-6 pb-12 text-center md:pt-10">
      <div class="self-start md:self-center"><app-brand /></div>

      <svg viewBox="0 0 220 170" class="mt-8 w-[200px] md:w-[220px]" aria-hidden="true">
        <circle cx="110" cy="88" r="70" fill="#e3fcef" />
        <circle cx="110" cy="88" r="50" fill="#36b37e" />
        <path d="M88 89l15 15 30-32" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" />
        <rect x="26" y="34" width="10" height="10" rx="2" fill="#0065ff" transform="rotate(20 31 39)" />
        <rect x="186" y="44" width="9" height="9" rx="2" fill="#ffc400" transform="rotate(-15 190 48)" />
        <rect x="178" y="128" width="10" height="10" rx="2" fill="#ff5630" transform="rotate(35 183 133)" />
        <rect x="30" y="130" width="8" height="8" rx="2" fill="#6554c0" transform="rotate(-25 34 134)" />
        <circle cx="58" cy="18" r="5" fill="#79f2c0" />
        <circle cx="164" cy="14" r="4" fill="#4c9aff" />
        <circle cx="16" cy="88" r="4" fill="#ffc400" />
        <circle cx="206" cy="92" r="5" fill="#0065ff" />
        <path d="M150 154l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffc400" />
      </svg>

      <h1 class="m-0 mt-6 text-[28px] leading-tight font-extrabold tracking-tight text-navy md:text-[34px]">You’re all done, {{ name() }}</h1>
      <p class="m-0 mt-3 max-w-[460px] text-base leading-relaxed text-muted-foreground">
        We’ve sent your details to {{ company() }}. You don’t need to do anything else right now.
      </p>

      @if (flow.receipt(); as r) {
        <div class="mt-6 flex w-full max-w-[420px] items-center gap-3 rounded-2xl border border-border bg-white p-4 text-start shadow-[0_1px_2px_rgba(9,30,66,0.06)]">
          <span class="flex size-10 items-center justify-center rounded-[11px] bg-accent text-primary"><ng-icon name="lucideHash" class="size-5" /></span>
          <span class="flex min-w-0 flex-1 flex-col leading-tight">
            <span class="text-xs text-muted-foreground">Your reference</span>
            <span class="text-base font-extrabold tracking-wide whitespace-nowrap text-navy sm:text-lg">{{ r.reference }}</span>
          </span>
          <span class="text-end text-xs text-muted-foreground">Submitted<br />{{ when(r.submitted_at) }}</span>
        </div>
      }

      <section class="mt-6 w-full rounded-2xl bg-white p-5 text-start shadow-[0_12px_32px_rgba(9,30,66,0.10)] md:p-6" aria-labelledby="next-title">
        <h2 id="next-title" class="m-0 text-base font-bold text-navy">What happens next</h2>
        <ol class="m-0 mt-4 flex list-none flex-col p-0">
          @for (s of nextSteps; track s.title; let last = $last) {
            <li class="flex gap-3.5">
              <span class="flex flex-col items-center">
                <span class="flex size-9 items-center justify-center rounded-full" [class]="s.cls"><ng-icon [name]="s.icon" class="size-[18px]" /></span>
                @if (!last) { <span class="my-1 w-0.5 flex-1 rounded bg-border"></span> }
              </span>
              <span class="flex flex-col pb-5 leading-snug">
                <span class="text-sm font-bold text-navy">{{ s.title }}</span>
                <span class="mt-0.5 text-[13px] text-muted-foreground">{{ s.text }}</span>
              </span>
            </li>
          }
        </ol>
      </section>

      @if (stub && flow.invite()?.token !== 'submitted') {
        <button type="button" class="btn btn-outline mt-6 h-11 px-4" (click)="restart()">
          <ng-icon name="lucideRefreshCw" class="size-4" />Start this demo again
        </button>
      }

      @if (flow.invite()?.hr_email; as hr) {
        <p class="m-0 mt-6 text-sm text-muted-foreground">
          Questions? <a class="font-semibold text-accent-foreground hover:underline" [href]="'mailto:' + hr">Email {{ hr }}</a>
        </p>
      }
    </div>
  `,
})
export class Done {
  readonly flow = inject(InviteFlow);
  readonly stub = inject(APP_ENV).useStubApi;
  readonly name = computed(() => this.flow.invite()?.candidate.first_name ?? '');
  readonly company = computed(() => this.flow.invite()?.company.name ?? 'your employer');

  readonly nextSteps = [
    { icon: 'lucideSearch', cls: 'bg-accent text-primary', title: 'We check your details', text: 'The verification team reviews your documents, usually within 2 working days.' },
    { icon: 'lucidePhone', cls: 'bg-[#fff7e6] text-[#b76e00]', title: 'We may contact you', text: 'If something is unclear, we’ll call or email you. Someone may visit your address.' },
    { icon: 'lucideCircleCheck', cls: 'bg-[#e3fcef] text-[#00875a]', title: 'Your employer gets the report', text: 'Most checks finish within 7 to 10 working days.' },
  ];

  /** Demo mode: forget this link's answers and open it fresh. */
  restart(): void {
    resetStubData(this.flow.invite()?.token);
    location.reload();
  }

  when(v: string): string {
    return displayDateTime(v, true);
  }
}
