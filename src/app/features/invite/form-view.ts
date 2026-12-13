import { NgTemplateOutlet } from '@angular/common';
import { afterNextRender, ChangeDetectionStrategy, Component, computed, inject, Injector, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

import { InviteFlow } from '@/core/invite/invite-flow';
import type { VerificationTypeKey } from '@/core/models';
import { CheckStep } from './steps/check-step';
import { Declaration } from './steps/declaration';
import { ReviewStep } from './steps/review-step';
import { StepList } from './steps/step-list';
import { Brand } from './ui/brand';
import { PersonalStep } from './steps/personal-step';
import { ShieldPattern } from './ui/shield-pattern';

/**
 * The stepper. Desktop (lg+): step rail beside the form, footer in the card.
 * Tablet (md): icon strip above the form, bottom bar. Mobile: compact header
 * with a segmented bar and a steps sheet, bottom bar.
 */
@Component({
  selector: 'app-form-view',
  imports: [NgTemplateOutlet, NgIcon, Brand, StepList, CheckStep, PersonalStep, ReviewStep, Declaration, ShieldPattern],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-h-dvh pb-28 lg:pb-16' },
  template: `
    @let step = flow.current();
    @let isReview = step.key === 'review';

    <!-- ===== Header band ===== -->
    <header class="relative overflow-hidden bg-navy text-white">
      <app-shield-pattern />
      <!-- Mobile header -->
      <div class="relative px-4 pt-3 pb-4 md:hidden">
        <div class="flex items-center gap-2">
          <button type="button" class="flex size-10 items-center justify-center rounded-full bg-white/10" aria-label="Back" (click)="flow.back()">
            <ng-icon name="lucideChevronLeft" class="size-5" />
          </button>
          <span class="flex-1"></span>
          <ng-container [ngTemplateOutlet]="savedChip" />
          <button
            type="button"
            class="flex h-10 items-center gap-1.5 rounded-full bg-white/12 px-3.5 text-[13px] font-bold"
            aria-haspopup="dialog"
            (click)="sheetOpen.set(true)"
          >
            <ng-icon name="lucideList" class="size-4" />{{ flow.index() + 1 }} of {{ flow.steps().length }}
          </button>
        </div>
        <div class="mt-3.5 flex gap-1" aria-hidden="true">
          @for (s of flow.steps(); track s.key; let i = $index) {
            <span class="h-1.5 flex-1 rounded-full" [class]="i < flow.index() ? 'bg-[#36b37e]' : i === flow.index() ? 'bg-ring' : 'bg-white/18'"></span>
          }
        </div>
      </div>

      <!-- Tablet / desktop header -->
      <div class="relative mx-auto hidden max-w-[1240px] px-6 pt-5 pb-[120px] md:block lg:px-10">
        <div class="flex items-center gap-3">
          <app-brand [inverse]="true" />
          <span class="flex-1"></span>
          <ng-container [ngTemplateOutlet]="savedChip" />
          <a class="btn h-9 px-3 text-[13px] text-[#dfe1e6] hover:bg-white/10" [href]="helpHref()">
            <ng-icon name="lucideCircleHelp" class="size-4" />Help
          </a>
        </div>
        <div class="mt-7 flex items-center gap-5">
          <div class="flex-1">
            <p class="m-0 text-[13px] font-semibold tracking-wide text-[#b3d4ff]">{{ flow.invite()!.company.name }} · Background verification</p>
            <p class="m-0 mt-1 text-2xl font-bold tracking-tight lg:text-[28px]">Hi {{ flow.invite()!.candidate.first_name }}, {{ greeting() }}</p>
          </div>
          <div class="relative size-[68px] shrink-0" role="img" [attr.aria-label]="flow.doneCount() + ' of ' + flow.fillableCount() + ' steps done'">
            <svg viewBox="0 0 68 68" class="size-full -rotate-90">
              <circle cx="34" cy="34" r="28" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="6" />
              <circle
                cx="34" cy="34" r="28" fill="none" stroke="#36b37e" stroke-width="6" stroke-linecap="round"
                [attr.stroke-dasharray]="ring().dash"
                class="transition-[stroke-dasharray] duration-500"
              />
            </svg>
            <span class="absolute inset-0 flex items-center justify-center text-[15px] font-extrabold">{{ flow.doneCount() }}/{{ flow.fillableCount() }}</span>
          </div>
        </div>
      </div>
    </header>

    <ng-template #savedChip>
      @switch (flow.saveState()) {
        @case ('saving') {
          <span class="flex h-8 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-semibold text-[#dfe1e6]" role="status">
            <ng-icon name="lucideLoaderCircle" class="size-3.5 animate-spin" />Saving…
          </span>
        }
        @case ('error') {
          <span class="flex h-8 items-center gap-1.5 rounded-full bg-[#ffebe6] px-3 text-xs font-semibold text-[#bf2600]" role="status">
            <ng-icon name="lucideCloudAlert" class="size-3.5" />Not saved
          </span>
        }
        @case ('saved') {
          <span class="flex h-8 items-center gap-1.5 rounded-full bg-[#36b37e]/18 px-3 text-xs font-semibold text-[#79f2c0]" role="status">
            <ng-icon name="lucideCloudCheck" class="size-3.5" />Saved
          </span>
        }
      }
    </ng-template>

    <!-- ===== Body ===== -->
    <div class="relative mx-auto max-w-[1240px] md:-mt-[92px] md:px-6 lg:grid lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start lg:gap-6 lg:px-10">
      <!-- Desktop rail -->
      <aside class="sticky top-6 hidden flex-col gap-4 lg:flex">
        <nav class="rounded-2xl bg-white p-3 shadow-[0_12px_32px_rgba(9,30,66,0.10)]" aria-label="Steps">
          <p class="m-0 px-2 pt-1 pb-2 text-xs font-bold tracking-wider text-muted-foreground uppercase">Your steps</p>
          <app-step-list />
        </nav>
        <ng-container [ngTemplateOutlet]="helpCard" />
      </aside>

      <div class="flex min-w-0 flex-col gap-4">
        <!-- Tablet strip -->
        <nav class="hidden rounded-2xl bg-white p-3 shadow-[0_12px_32px_rgba(9,30,66,0.10)] md:block lg:hidden" aria-label="Steps">
          <ol class="m-0 flex list-none items-start justify-between gap-1 p-0">
            @for (s of flow.steps(); track s.key; let i = $index) {
              @let cur = i === flow.index();
              @let done = flow.complete()[i] && i <= flow.reached() && !cur;
              @let open = flow.canOpen(i);
              <li class="flex min-w-0 flex-1 flex-col items-center">
                <button
                  type="button"
                  class="flex w-full flex-col items-center gap-1.5 rounded-xl py-1.5 disabled:cursor-default"
                  [disabled]="!open"
                  [attr.aria-current]="cur ? 'step' : null"
                  [attr.aria-label]="s.title + (done ? ', done' : '')"
                  (click)="flow.goTo(i)"
                >
                  <span
                    class="relative flex size-11 items-center justify-center rounded-xl"
                    [class]="!cur && !done && !open ? 'bg-muted text-[#97a0af]' : s.tileClass + ' ' + s.iconClass"
                    [style.box-shadow]="cur ? '0 0 0 3px #fff, 0 0 0 5px #4c9aff' : null"
                  >
                    <ng-icon [name]="s.icon" class="size-5" />
                    @if (done) {
                      <span class="absolute -right-1.5 -bottom-1.5 flex size-[18px] items-center justify-center rounded-full border-2 border-white bg-[#36b37e] text-white">
                        <ng-icon name="lucideCheck" class="size-2.5" strokeWidth="4" />
                      </span>
                    }
                  </span>
                  <span class="max-w-full truncate px-0.5 text-[11px] font-semibold" [class]="cur ? 'text-accent-foreground' : done ? 'text-navy' : 'text-muted-foreground'">{{ s.short }}</span>
                </button>
              </li>
            }
          </ol>
        </nav>

        <!-- Main card -->
        <main
          class="min-w-0 bg-white px-4 pt-6 pb-6 sm:px-6 md:rounded-2xl md:shadow-[0_12px_32px_rgba(9,30,66,0.10)] lg:px-9 lg:pt-8"
          [attr.aria-labelledby]="'step-title'"
        >
          <div class="flex items-start gap-4">
            <span class="hidden size-[52px] shrink-0 items-center justify-center rounded-[14px] sm:flex" [class]="step.tileClass + ' ' + step.iconClass">
              <ng-icon [name]="step.icon" class="size-[26px]" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="m-0 text-xs font-bold tracking-wider text-primary uppercase">Step {{ flow.index() + 1 }} of {{ flow.steps().length }}</p>
              <h1 id="step-title" class="m-0 mt-1 text-[22px] leading-tight font-bold tracking-tight text-navy sm:text-[26px]" tabindex="-1">{{ step.title }}</h1>
              <p class="m-0 mt-1.5 text-[15px] leading-snug text-muted-foreground">{{ step.description }}</p>
            </div>
            <span class="hidden h-8 shrink-0 items-center gap-1.5 rounded-full bg-muted px-3 text-xs font-semibold text-[#42526e] sm:flex">
              <ng-icon name="lucideClock" class="size-3.5" />About {{ step.minutes }} min
            </span>
          </div>

          @if (showErrors()) {
            <div class="mt-6 flex items-start gap-3 rounded-xl border border-[#ffbdad] bg-[#ffebe6] p-3.5 text-sm text-[#bf2600]" role="alert">
              <ng-icon name="lucideTriangleAlert" class="mt-0.5 size-[18px] shrink-0" />
              <span>
                <strong class="font-bold">{{ errorCount() }} {{ errorCount() === 1 ? 'thing needs' : 'things need' }} fixing</strong>
                before you can continue. They’re marked below.
              </span>
            </div>
          }

          <div class="mt-7 border-t border-border pt-7">
            @switch (step.key) {
              @case ('personal') {
                <app-personal-step />
              }
              @case ('review') {
                <div class="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-7">
                  <app-review-step />
                  <!-- Desktop: declaration beside the summary. -->
                  <section class="sticky top-6 hidden flex-col gap-5 rounded-2xl border border-border bg-surface-subtle p-5 lg:flex" aria-label="Declaration">
                    <app-declaration sigId="signature-side" />
                    <button
                      type="button"
                      class="btn btn-primary h-12 w-full shadow-[0_6px_16px_rgba(0,101,255,0.28)]"
                      [disabled]="flow.submitting()"
                      (click)="flow.trySubmit()"
                    >
                      @if (flow.submitting()) {
                        <ng-icon name="lucideLoaderCircle" class="size-[18px] animate-spin" />Submitting…
                      } @else {
                        <ng-icon name="lucideSend" class="size-[18px]" />Submit for verification
                      }
                    </button>
                    <p class="m-0 flex items-start gap-1.5 text-xs leading-snug text-muted-foreground">
                      <ng-icon name="lucideLock" class="mt-px size-3.5 shrink-0" />You can’t change your answers after submitting.
                    </p>
                  </section>
                </div>
              }
              @default {
                <app-check-step [type]="checkKey()" />
              }
            }
          </div>

          <!-- Desktop footer -->
          @if (!isReview) {
            <div class="mt-9 hidden items-center gap-4 border-t border-border pt-6 lg:flex">
              <button type="button" class="btn btn-outline h-12 px-5" (click)="flow.back()">
                <ng-icon name="lucideArrowLeft" class="size-[18px]" />Back
              </button>
              <span class="flex flex-1 items-center justify-center gap-1.5 text-[13px] text-muted-foreground">
                <ng-icon name="lucideLock" class="size-3.5" />Your answers are encrypted and saved as you go
              </span>
              <button type="button" class="btn btn-primary h-12 px-6 shadow-[0_6px_16px_rgba(0,101,255,0.28)]" (click)="next()">
                {{ nextLabel() }}<ng-icon name="lucideArrowRight" class="size-[18px]" />
              </button>
            </div>
          }
        </main>

        @if (isReview) {
          <!-- Declaration below the summary until desktop, where it moves to the side. -->
          <section class="mx-4 rounded-2xl border border-border bg-white p-5 md:mx-0 md:border-0 md:shadow-[0_12px_32px_rgba(9,30,66,0.10)] lg:hidden" aria-label="Declaration">
            <app-declaration />
          </section>
        }
      </div>

    </div>

    <ng-template #helpCard>
      <div class="flex gap-3 rounded-2xl border border-border bg-white p-4">
        <span class="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#fff7e6] text-[#b76e00]"><ng-icon name="lucideLifeBuoy" class="size-[18px]" /></span>
        <span class="flex flex-col gap-1 text-[13px] leading-snug text-muted-foreground">
          <span class="text-sm font-bold text-navy">Stuck on something?</span>
          You can leave and come back to this link any time before {{ expires() }}.
          @if (flow.invite()!.hr_email; as hr) {
            <a class="font-semibold text-accent-foreground hover:underline" [href]="'mailto:' + hr">Contact your HR</a>
          }
        </span>
      </div>
    </ng-template>

    <!-- ===== Bottom bar (tablet + mobile) ===== -->
    <div class="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white/95 px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur md:px-6 lg:hidden">
      <div class="mx-auto flex max-w-[760px] items-center gap-3">
        <button type="button" class="btn btn-outline size-12 shrink-0 p-0 md:w-auto md:px-5" aria-label="Back" (click)="flow.back()">
          <ng-icon name="lucideArrowLeft" class="size-[18px]" /><span class="hidden md:inline">Back</span>
        </button>
        <span class="hidden flex-1 items-center gap-1.5 text-[13px] text-muted-foreground md:flex">
          <ng-icon name="lucideClock" class="size-3.5" />About {{ flow.minutesLeft() }} min left
        </span>
        @if (isReview) {
          <button type="button" class="btn btn-primary h-12 flex-1 md:flex-none md:px-6" [disabled]="flow.submitting()" (click)="flow.trySubmit()">
            @if (flow.submitting()) {
              <ng-icon name="lucideLoaderCircle" class="size-[18px] animate-spin" />Submitting…
            } @else {
              <ng-icon name="lucideSend" class="size-[18px]" />Submit for verification
            }
          </button>
        } @else {
          <button type="button" class="btn btn-primary h-12 flex-1 md:flex-none md:px-6" (click)="next()">
            {{ nextLabel() }}<ng-icon name="lucideArrowRight" class="size-[18px]" />
          </button>
        }
      </div>
    </div>

    <!-- ===== Steps sheet (mobile) ===== -->
    @if (sheetOpen()) {
      <div class="fixed inset-0 z-40 bg-[#091e42]/50 md:hidden" (click)="sheetOpen.set(false)"></div>
      <div class="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-white px-4 pt-2.5 pb-8 md:hidden" role="dialog" aria-modal="true" aria-label="All steps">
        <span class="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-border"></span>
        <div class="mb-2 flex items-center px-2">
          <span class="flex-1 text-lg font-bold text-navy">Your steps</span>
          <span class="text-[13px] font-semibold text-muted-foreground">{{ flow.doneCount() }} of {{ flow.fillableCount() }} done</span>
          <button type="button" class="ms-2 flex size-9 items-center justify-center rounded-full hover:bg-muted" aria-label="Close" (click)="sheetOpen.set(false)">
            <ng-icon name="lucideX" class="size-[18px]" />
          </button>
        </div>
        <app-step-list [chevrons]="true" (opened)="sheetOpen.set(false)" />
      </div>
    }
  `,
})
export class FormView {
  readonly flow = inject(InviteFlow);
  readonly sheetOpen = signal(false);
  private readonly injector = inject(Injector);

  readonly checkKey = computed(() => this.flow.current().key as VerificationTypeKey);
  readonly errorCount = computed(() => this.flow.errorCount(this.flow.current().key));
  readonly showErrors = computed(() => this.flow.attempted().has(this.flow.current().key) && this.errorCount() > 0);

  readonly ring = computed(() => {
    const c = 2 * Math.PI * 28;
    const done = this.flow.fillableCount() ? this.flow.doneCount() / this.flow.fillableCount() : 0;
    return { dash: `${(c * done).toFixed(1)} ${c.toFixed(1)}` };
  });

  readonly greeting = computed(() => {
    const left = this.flow.fillableCount() - this.flow.doneCount();
    if (left === 0) return 'you’re ready to submit.';
    return `${left} ${left === 1 ? 'step' : 'steps'} to go.`;
  });

  readonly nextLabel = computed(() => {
    const next = this.flow.steps()[this.flow.index() + 1];
    return next?.key === 'review' ? 'Save and review' : 'Save and continue';
  });

  readonly expires = computed(() => {
    const v = this.flow.invite()!.expires_at;
    const d = new Date(v.slice(0, 10) + 'T00:00:00');
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  });

  readonly helpHref = computed(() => {
    const hr = this.flow.invite()!.hr_email;
    return hr ? `mailto:${hr}` : '#';
  });

  next(): void {
    if (!this.flow.next()) {
      // Bring the first invalid field into view.
      afterNextRender(() => {
        const el = document.querySelector<HTMLElement>('main [aria-invalid="true"], main .field-error');
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) el.focus({ preventScroll: true });
      }, { injector: this.injector });
    }
  }
}
