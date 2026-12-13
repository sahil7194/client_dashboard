import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

import { InviteFlow } from '@/core/invite/invite-flow';

/** The two consent ticks and the typed signature. Submitting is done by the page's button. */
@Component({
  selector: 'app-declaration',
  imports: [NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-4' },
  template: `
    <div class="flex items-center gap-2.5">
      <span class="flex size-9 items-center justify-center rounded-[10px] bg-accent text-primary"><ng-icon name="lucideScale" class="size-[18px]" /></span>
      <h2 class="m-0 text-lg font-bold text-navy">Declaration</h2>
    </div>

    <label class="flex cursor-pointer gap-3 rounded-xl border p-3.5 text-sm leading-snug text-body transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50" [class]="box(flow.accuracy())">
      <input type="checkbox" class="sr-only" [checked]="flow.accuracy()" (change)="flow.accuracy.set($any($event.target).checked)" />
      <span class="mt-px flex size-5 shrink-0 items-center justify-center rounded-md border-2" [class]="tick(flow.accuracy())">
        @if (flow.accuracy()) { <ng-icon name="lucideCheck" class="size-3" strokeWidth="3.5" /> }
      </span>
      <span>The information I’ve given is true and complete. I understand that false details can lead to my offer being withdrawn.</span>
    </label>

    <label class="flex cursor-pointer gap-3 rounded-xl border p-3.5 text-sm leading-snug text-body transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50" [class]="box(flow.authorisation())">
      <input type="checkbox" class="sr-only" [checked]="flow.authorisation()" (change)="flow.authorisation.set($any($event.target).checked)" />
      <span class="mt-px flex size-5 shrink-0 items-center justify-center rounded-md border-2" [class]="tick(flow.authorisation())">
        @if (flow.authorisation()) { <ng-icon name="lucideCheck" class="size-3" strokeWidth="3.5" /> }
      </span>
      <span>I authorise {{ company() }} and its verification partner to contact the people and organisations I’ve listed to confirm these details.</span>
    </label>

    <div class="flex flex-col gap-1.5">
      <label [for]="sigId()" class="field-label">Type your full name to sign *</label>
      <div class="relative">
        <ng-icon name="lucidePenLine" class="pointer-events-none absolute top-[15px] left-3.5 size-[18px] text-muted-foreground" />
        <input
          [id]="sigId()"
          class="field-input font-serif text-lg italic"
          style="padding-inline-start: 42px"
          autocomplete="name"
          [placeholder]="fullName()"
          [value]="flow.signature()"
          [attr.aria-invalid]="missing().signature || null"
          (input)="flow.signature.set($any($event.target).value)"
        />
      </div>
      <p class="field-hint">Signed on {{ today }}</p>
    </div>

    @if (flow.submitTried() && !flow.signed()) {
      <p class="field-error flex items-center gap-1.5" role="alert">
        <ng-icon name="lucideCircleAlert" class="size-3.5 shrink-0" />Tick both boxes and type your name to submit.
      </p>
    }
    @if (flow.submitError(); as e) {
      <p class="flex items-start gap-2 rounded-xl border border-[#ffbdad] bg-[#ffebe6] p-3 text-sm text-[#bf2600]" role="alert">
        <ng-icon name="lucideCircleAlert" class="mt-0.5 size-4 shrink-0" />{{ e }}
      </p>
    }
  `,
})
export class Declaration {
  readonly flow = inject(InviteFlow);
  /** The page shows one copy per layout, so ids must differ. */
  readonly sigId = input('signature');
  readonly today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

  readonly company = computed(() => this.flow.invite()?.company.name ?? 'the employer');
  readonly fullName = computed(() => {
    const c = this.flow.invite()?.candidate;
    return c ? [c.first_name, c.last_name].filter(Boolean).join(' ') : '';
  });
  readonly missing = computed(() => ({
    signature: this.flow.submitTried() && this.flow.signature().trim().length < 2,
  }));

  box(on: boolean): string {
    return on ? 'border-[#b3d4ff] bg-[#f4f8ff]' : this.flow.submitTried() ? 'border-[#ff8f73] bg-white' : 'border-border bg-white hover:bg-surface-subtle';
  }

  tick(on: boolean): string {
    return on ? 'border-primary bg-primary text-white' : 'border-input bg-white';
  }
}
