import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

import { INVITE_CONFIG, PERSONAL_SECTIONS, sectionFields, type InviteField } from '@/core/invite/invite-fields';
import { displayValue } from '@/core/invite/invite-form';
import { InviteFlow, type StepKey } from '@/core/invite/invite-flow';
import { fileExt, uploadName } from '@/core/invite/upload-name';
import type { VerificationTypeKey } from '@/core/models';

interface Row {
  label: string;
  value: string;
  wide: boolean;
}

interface Block {
  key: StepKey;
  title: string;
  icon: string;
  tileClass: string;
  iconClass: string;
  entries: { heading: string | null; rows: Row[]; files: string[] }[];
}

/** Read-only summary of every step, each with an Edit link. Collapsible below desktop. */
@Component({
  selector: 'app-review-step',
  imports: [NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-3 lg:gap-4' },
  template: `
    @for (b of blocks(); track b.key) {
      @let open = isOpen(b.key);
      <section class="overflow-hidden rounded-2xl border border-border bg-white">
        <div class="flex items-center gap-3 p-3.5 sm:px-5 sm:py-4">
          <span class="flex size-10 shrink-0 items-center justify-center rounded-[11px]" [class]="b.tileClass + ' ' + b.iconClass">
            <ng-icon [name]="b.icon" class="size-5" />
          </span>
          <button
            type="button"
            class="flex min-w-0 flex-1 items-center gap-2 text-start lg:pointer-events-none"
            [attr.aria-expanded]="open"
            (click)="toggle(b.key)"
          >
            <span class="flex min-w-0 flex-1 flex-col leading-tight">
              <span class="text-base font-bold text-navy">{{ b.title }}</span>
              <span class="mt-0.5 flex items-center gap-1 text-xs text-[#00875a]">
                <ng-icon name="lucideCircleCheck" class="size-3.5" />{{ countText(b) }}
              </span>
            </span>
            <span class="flex lg:hidden"><ng-icon [name]="open ? 'lucideChevronUp' : 'lucideChevronDown'" class="size-5 text-muted-foreground" /></span>
          </button>
          <button type="button" class="btn btn-soft h-9 px-3 text-[13px]" [attr.aria-label]="'Edit ' + b.title" (click)="flow.goTo(flow.indexOf(b.key))">
            <ng-icon name="lucidePencil" class="size-3.5" />Edit
          </button>
        </div>
        <div class="border-t border-border px-4 pt-3 pb-4 sm:px-5 lg:block" [class.hidden]="!open">
          @for (e of b.entries; track $index) {
            @if (e.heading) {
              <p class="mt-2 mb-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">{{ e.heading }}</p>
            }
            <dl class="m-0 grid grid-cols-1 gap-x-6 gap-y-3 py-1.5 sm:grid-cols-2">
              @for (r of e.rows; track r.label) {
                <div class="flex min-w-0 flex-col gap-0.5" [class.sm:col-span-2]="r.wide">
                  <dt class="text-xs text-muted-foreground">{{ r.label }}</dt>
                  <dd class="m-0 text-sm font-semibold break-words text-navy">{{ r.value }}</dd>
                </div>
              }
            </dl>
            @if (e.files.length) {
              <div class="mt-2 flex flex-wrap gap-2">
                @for (p of e.files; track p) {
                  <span class="inline-flex max-w-full items-center gap-2 rounded-lg border border-border bg-surface-subtle py-1.5 ps-1.5 pe-2.5 text-[13px] font-semibold text-body">
                    <span class="rounded px-1 py-px text-[9px] font-extrabold text-white" [class]="ext(p) === 'PDF' ? 'bg-destructive' : 'bg-primary'">{{ ext(p) }}</span>
                    <span class="truncate">{{ name(p) }}</span>
                  </span>
                }
              </div>
            }
          }
        </div>
      </section>
    }
  `,
})
export class ReviewStep {
  readonly flow = inject(InviteFlow);
  private readonly expanded = signal<ReadonlySet<StepKey>>(new Set(['personal']));

  readonly blocks = computed<Block[]>(() => {
    this.flow.complete();
    return this.flow
      .steps()
      .filter(s => s.key !== 'review')
      .map(s => {
        const fields = s.key === 'personal' ? sectionFields(PERSONAL_SECTIONS) : sectionFields(INVITE_CONFIG[s.key as VerificationTypeKey].sections);
        const raws =
          s.key === 'personal'
            ? [this.flow.personal.getRawValue()]
            : this.flow.checkForms.get(s.key as VerificationTypeKey)!.getRawValue();
        const noun = s.key === 'personal' ? null : INVITE_CONFIG[s.key as VerificationTypeKey].repeatable?.noun;
        return {
          key: s.key,
          title: s.title,
          icon: s.icon,
          tileClass: s.tileClass,
          iconClass: s.iconClass,
          entries: raws.map((raw, i) => ({
            heading: raws.length > 1 && noun ? `${noun === 'ID' ? noun : noun[0].toUpperCase() + noun.slice(1)} ${i + 1}` : null,
            rows: rowsOf(fields, raw),
            files: filesOf(fields, raw),
          })),
        };
      });
  });

  isOpen(key: StepKey): boolean {
    return this.expanded().has(key);
  }

  toggle(key: StepKey): void {
    this.expanded.update(s => {
      const next = new Set(s);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  countText(b: Block): string {
    const n = b.entries.length;
    return n > 1 ? `${n} added` : 'Complete';
  }

  ext(p: string): string {
    return fileExt(p);
  }

  name(p: string): string {
    return uploadName(p);
  }
}

function rowsOf(fields: InviteField[], raw: Record<string, unknown>): Row[] {
  return fields
    .filter(f => f.kind !== 'file' && f.kind !== 'files')
    .map(f => ({ label: f.label, value: displayValue(f, raw[f.key]), wide: f.kind === 'textarea' || f.span === 2 }))
    .filter(r => r.value);
}

function filesOf(fields: InviteField[], raw: Record<string, unknown>): string[] {
  return fields.flatMap(f => {
    const v = raw[f.key];
    if (f.kind === 'file') return typeof v === 'string' && v ? [v] : [];
    if (f.kind === 'files') return Array.isArray(v) ? v.map(String) : [];
    return [];
  });
}
