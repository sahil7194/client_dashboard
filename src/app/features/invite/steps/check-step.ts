import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

import { INVITE_CONFIG, sectionFields } from '@/core/invite/invite-fields';
import { displayValue } from '@/core/invite/invite-form';
import { InviteFlow } from '@/core/invite/invite-flow';
import type { VerificationTypeKey } from '@/core/models';
import { FieldSections } from '../ui/field-sections';

/**
 * One check's entries. A single-entry check is just its sections; a repeatable
 * one shows finished entries as summary rows and the one being edited open.
 */
@Component({
  selector: 'app-check-step',
  imports: [NgIcon, FieldSections],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-4' },
  template: `
    @let arr = flow.checkForms.get(type())!;
    @let rep = config().repeatable;
    @for (g of arr.controls; track g; let i = $index) {
      @if (!rep || i === active()) {
        <section
          class="flex flex-col"
          [class]="rep && arr.length > 1 ? 'rounded-2xl border-2 border-[#b3d4ff] bg-white p-4 sm:p-5' : ''"
          [attr.aria-label]="rep ? label(i) : null"
        >
          @if (rep && arr.length > 1) {
            <div class="mb-5 flex items-center gap-2.5">
              <span class="flex size-7 items-center justify-center rounded-full bg-primary text-[13px] font-bold text-white">{{ i + 1 }}</span>
              <span class="flex-1 text-[15px] font-bold text-navy">{{ label(i) }}</span>
              <button type="button" class="btn btn-ghost h-9 px-2.5 text-[13px] text-destructive" (click)="remove(i)">
                <ng-icon name="lucideTrash2" class="size-4" />Remove
              </button>
            </div>
          }
          <app-field-sections [sections]="config().sections" [group]="g" [token]="flow.invite()!.token" [idPrefix]="type() + i" />
        </section>
      } @else {
        <div class="flex items-center gap-3 rounded-[14px] border border-border bg-white p-3.5 shadow-[0_1px_2px_rgba(9,30,66,0.06)]">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-[11px]" [class]="g.valid ? 'bg-[#e3fcef] text-[#00875a]' : 'bg-[#fff4e5] text-[#b76e00]'">
            <ng-icon [name]="g.valid ? 'lucideCircleCheck' : 'lucideCircleAlert'" class="size-5" />
          </span>
          <span class="flex min-w-0 flex-1 flex-col leading-tight">
            <span class="truncate text-[15px] font-bold text-navy">{{ summary(i).title || label(i) }}</span>
            <span class="truncate text-[13px] text-muted-foreground">{{ g.valid ? summary(i).sub : 'Some details are missing' }}</span>
          </span>
          <button type="button" class="btn btn-outline h-9 px-3 text-[13px]" [attr.aria-label]="'Edit ' + label(i)" (click)="active.set(i)">
            <ng-icon name="lucidePencil" class="size-3.5" />Edit
          </button>
        </div>
      }
    }

    @if (rep && arr.length < rep.max) {
      <button
        type="button"
        class="flex h-14 items-center justify-center gap-2 rounded-[14px] border-2 border-dashed border-[#b3d4ff] bg-surface-subtle text-[15px] font-bold text-accent-foreground transition-colors hover:border-primary hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        (click)="add()"
      >
        <span class="flex size-6 items-center justify-center rounded-full bg-primary text-white"><ng-icon name="lucidePlus" class="size-3.5" strokeWidth="3" /></span>
        Add another {{ rep.noun }}
      </button>
    }
  `,
})
export class CheckStep {
  readonly type = input.required<VerificationTypeKey>();
  readonly flow = inject(InviteFlow);

  readonly config = computed(() => INVITE_CONFIG[this.type()]);
  readonly active = signal(0);

  constructor() {
    // On opening a check, edit the first entry that still needs work (else the last).
    effect(() => {
      const arr = this.flow.checkForms.get(this.type());
      untracked(() => {
        if (!arr) return;
        const firstInvalid = arr.controls.findIndex(g => g.invalid);
        this.active.set(firstInvalid >= 0 ? firstInvalid : arr.length - 1);
      });
    });
  }

  label(i: number): string {
    const noun = this.config().repeatable?.noun ?? 'entry';
    return `${cap(noun)} ${i + 1}`;
  }

  /** Two short lines describing an entry, from its first filled fields. */
  summary(i: number): { title: string; sub: string } {
    this.flow.complete(); // refresh with form changes
    const g = this.flow.checkForms.get(this.type())!.at(i);
    const raw = g.getRawValue();
    const values = sectionFields(this.config().sections)
      .filter(f => f.kind !== 'file' && f.kind !== 'files')
      .map(f => displayValue(f, raw[f.key]))
      .filter(Boolean);
    return { title: values[0] ?? '', sub: values.slice(1, 4).join(' · ') };
  }

  add(): void {
    const arr = this.flow.checkForms.get(this.type())!;
    arr.at(this.active())?.markAllAsTouched();
    this.flow.addEntry(this.type());
    this.active.set(arr.length - 1);
  }

  remove(i: number): void {
    this.flow.removeEntry(this.type(), i);
    const arr = this.flow.checkForms.get(this.type())!;
    this.active.set(Math.min(i, arr.length - 1));
  }
}

function cap(s: string): string {
  return s === 'ID' ? s : s[0].toUpperCase() + s.slice(1);
}
