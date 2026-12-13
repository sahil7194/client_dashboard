import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

import { displayDateTime } from '@/core/invite/invite-form';
import { InviteFlow } from '@/core/invite/invite-flow';
import { Brand } from '../ui/brand';
import { ShieldPattern } from '../ui/shield-pattern';

/** First screen: who asked, which checks, how long, what to have ready. */
@Component({
  selector: 'app-welcome',
  imports: [NgIcon, Brand, ShieldPattern],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-h-dvh pb-28 md:pb-16' },
  template: `
    @let inv = flow.invite()!;
    <header class="relative overflow-hidden bg-navy text-white">
      <app-shield-pattern />
      <div class="relative mx-auto max-w-[1120px] px-5 pt-5 pb-10 md:px-8 md:pb-[150px]">
        <app-brand [inverse]="true" />
        <div class="mt-8 grid items-center gap-8 md:mt-12 md:grid-cols-[minmax(0,1fr)_300px] lg:grid-cols-[minmax(0,1fr)_380px]">
          <div>
            <span class="inline-flex h-8 items-center gap-2 rounded-full bg-white/10 px-3 text-xs font-semibold text-[#b3d4ff]">
              <ng-icon name="lucideBuilding2" class="size-3.5" />Requested by {{ inv.company.name }}
            </span>
            <h1 class="m-0 mt-4 text-[30px] leading-[1.15] font-extrabold tracking-tight md:text-[40px] lg:text-[46px]">
              Hi {{ inv.candidate.first_name }}, let’s verify your background
            </h1>
            <p class="m-0 mt-4 max-w-[560px] text-base leading-relaxed text-[#dfe1e6] md:text-lg">
              {{ inv.company.name }} needs a few details to complete your background check. It takes about
              {{ flow.totalMinutes() }} minutes, and your progress saves as you go.
            </p>
            @if (resuming()) {
              <p class="m-0 mt-4 inline-flex items-center gap-2 rounded-xl bg-[#36b37e]/16 px-3 py-2 text-sm font-semibold text-[#79f2c0]">
                <ng-icon name="lucideCloudCheck" class="size-4" />Welcome back. Your answers are saved.
              </p>
            }
          </div>
          <!-- Hero illustration -->
          <svg viewBox="0 0 380 300" class="mx-auto hidden w-full max-w-[380px] md:block" aria-hidden="true">
            <ellipse cx="190" cy="270" rx="150" ry="16" fill="#091e42" opacity=".35" />
            <g transform="rotate(-8 130 150)">
              <rect x="40" y="70" width="190" height="124" rx="16" fill="#fff" />
              <rect x="40" y="70" width="190" height="34" rx="16" fill="#0065ff" />
              <rect x="40" y="90" width="190" height="14" fill="#0065ff" />
              <circle cx="88" cy="146" r="24" fill="#e9f2ff" />
              <circle cx="88" cy="140" r="9" fill="#4c9aff" />
              <path d="M70 162c4-10 32-10 36 0" fill="#4c9aff" />
              <rect x="124" y="128" width="80" height="8" rx="4" fill="#dfe1e6" />
              <rect x="124" y="144" width="62" height="8" rx="4" fill="#dfe1e6" />
              <rect x="124" y="160" width="72" height="8" rx="4" fill="#dfe1e6" />
              <rect x="56" y="80" width="54" height="8" rx="4" fill="#fff" opacity=".7" />
            </g>
            <g transform="rotate(6 270 140)">
              <rect x="210" y="40" width="120" height="156" rx="12" fill="#f4f5f7" stroke="#dfe1e6" stroke-width="2" />
              <rect x="228" y="64" width="70" height="8" rx="4" fill="#c1c7d0" />
              <rect x="228" y="82" width="84" height="6" rx="3" fill="#dfe1e6" />
              <rect x="228" y="96" width="76" height="6" rx="3" fill="#dfe1e6" />
              <rect x="228" y="110" width="84" height="6" rx="3" fill="#dfe1e6" />
              <rect x="228" y="124" width="56" height="6" rx="3" fill="#dfe1e6" />
              <path d="M232 168c8-10 14 6 22-4s12 4 20-2" fill="none" stroke="#0065ff" stroke-width="2.5" stroke-linecap="round" />
            </g>
            <g transform="translate(250 170)">
              <circle r="46" fill="#36b37e" opacity=".22" />
              <path d="M0-34l26 10v18c0 17-11 29-26 34-15-5-26-17-26-34v-18z" fill="#36b37e" />
              <path d="M-11 2l8 8 15-16" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
            </g>
            <circle cx="60" cy="40" r="6" fill="#4c9aff" />
            <circle cx="340" cy="230" r="5" fill="#79f2c0" />
            <path d="M330 20l4 9 9 4-9 4-4 9-4-9-9-4 9-4z" fill="#ffc400" />
          </svg>
        </div>
      </div>
    </header>

    <div class="relative mx-auto grid max-w-[1120px] gap-5 px-4 pt-5 md:-mt-[110px] md:grid-cols-[minmax(0,1fr)_340px] md:px-8 md:pt-0">
      <section class="rounded-2xl bg-white p-5 shadow-[0_12px_32px_rgba(9,30,66,0.10)] md:p-7" aria-labelledby="checks-title">
        <div class="flex items-center justify-between gap-3">
          <h2 id="checks-title" class="m-0 text-lg font-bold text-navy">What we’ll ask for</h2>
          <span class="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted px-2.5 text-xs font-semibold text-[#42526e]">
            <ng-icon name="lucideClock" class="size-3.5" />About {{ flow.totalMinutes() }} min
          </span>
        </div>
        <ul class="m-0 mt-4 grid list-none gap-2.5 p-0 sm:grid-cols-2">
          @for (s of flow.steps().slice(0, -1); track s.key; let i = $index) {
            <li class="flex items-center gap-3 rounded-xl border border-border p-3">
              <span class="flex size-10 shrink-0 items-center justify-center rounded-[11px]" [class]="s.tileClass + ' ' + s.iconClass">
                <ng-icon [name]="s.icon" class="size-5" />
              </span>
              <span class="flex min-w-0 flex-col leading-tight">
                <span class="text-sm font-bold text-navy">{{ s.title }}</span>
                <span class="mt-0.5 text-xs text-muted-foreground">Step {{ i + 1 }} · {{ s.minutes }} min</span>
              </span>
            </li>
          }
        </ul>

        <div class="mt-6 hidden items-center gap-4 md:flex">
          <button type="button" class="btn btn-primary h-[52px] px-7 text-base shadow-[0_6px_16px_rgba(0,101,255,0.28)]" (click)="flow.start()">
            {{ resuming() ? 'Continue where you left off' : 'Start verification' }}<ng-icon name="lucideArrowRight" class="size-5" />
          </button>
          <span class="text-[13px] text-muted-foreground">Link valid until {{ expires() }}</span>
        </div>
      </section>

      <aside class="flex flex-col gap-4">
        <section class="rounded-2xl bg-white p-5 shadow-[0_12px_32px_rgba(9,30,66,0.10)]" aria-labelledby="ready-title">
          <h2 id="ready-title" class="m-0 flex items-center gap-2 text-base font-bold text-navy">
            <span class="flex size-8 items-center justify-center rounded-[9px] bg-[#fff7e6] text-[#b76e00]"><ng-icon name="lucideLightbulb" class="size-4" /></span>
            Keep these handy
          </h2>
          <ul class="m-0 mt-3 flex list-none flex-col gap-2.5 p-0 text-sm text-body">
            @for (t of tips(); track t.text) {
              <li class="flex items-start gap-2.5"><ng-icon [name]="t.icon" class="mt-0.5 size-4 shrink-0 text-primary" />{{ t.text }}</li>
            }
          </ul>
        </section>
        <section class="flex gap-3 rounded-2xl border border-border bg-white p-4">
          <span class="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#e3fcef] text-[#00875a]"><ng-icon name="lucideShieldCheck" class="size-[18px]" /></span>
          <p class="m-0 text-[13px] leading-snug text-muted-foreground">
            <span class="block text-sm font-bold text-navy">Private and secure</span>
            Only {{ inv.company.name }} and its verification team can see what you share.
          </p>
        </section>
      </aside>
    </div>

    <!-- Mobile start bar -->
    <div class="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
      <button type="button" class="btn btn-primary h-[52px] w-full text-base" (click)="flow.start()">
        {{ resuming() ? 'Continue' : 'Start verification' }}<ng-icon name="lucideArrowRight" class="size-5" />
      </button>
      <p class="m-0 mt-2 text-center text-xs text-muted-foreground">Link valid until {{ expires() }}</p>
    </div>
  `,
})
export class Welcome {
  readonly flow = inject(InviteFlow);
  readonly resuming = computed(() => !!this.flow.invite()?.draft);
  readonly expires = computed(() => displayDateTime(this.flow.invite()?.expires_at));

  readonly tips = computed(() => {
    const checks = this.flow.invite()?.checks ?? [];
    const out: { icon: string; text: string }[] = [];
    if (checks.includes('identity') || checks.includes('pcc')) out.push({ icon: 'lucideIdCard', text: 'A government ID, like Aadhaar, PAN or passport' });
    if (checks.includes('address')) out.push({ icon: 'lucideHouse', text: 'Proof of your current address' });
    if (checks.includes('education')) out.push({ icon: 'lucideGraduationCap', text: 'Your highest degree certificate or marksheet' });
    if (checks.includes('employment')) out.push({ icon: 'lucideBriefcase', text: 'Relieving or experience letters, and HR contacts' });
    if (checks.includes('reference')) out.push({ icon: 'lucideUserCheck', text: 'Names and numbers of people who know your work' });
    out.push({ icon: 'lucideCamera', text: 'Your phone camera works too, for photos of documents' });
    return out;
  });
}
