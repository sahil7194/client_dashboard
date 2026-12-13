import { Component, computed, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

import { CHECK_STATUS_LABELS, type CheckStatus, chipClass, STATUS_DOT } from '@/core/constants/check-status';
import { CHECK_TYPES, type CheckType, type CheckTypeMeta } from '@/core/constants/check-types';
import { avatarClass, initials } from '@/core/models';

/** Coloured status pill. Pass a check status key or any label. */
@Component({
  selector: 'app-chip',
  template: `<span class="chip" [class]="cls()">{{ text() }}</span>`,
})
export class Chip {
  readonly status = input<string | null | undefined>();
  readonly label = input<string | null>(null);
  protected readonly text = computed(() => this.label() ?? CHECK_STATUS_LABELS[this.status() as CheckStatus] ?? this.status() ?? '—');
  protected readonly cls = computed(() => chipClass(this.text()));
}

/** Initials in a tinted circle. */
@Component({
  selector: 'app-avatar',
  template: `<span class="flex shrink-0 items-center justify-center rounded-full font-bold" [class]="tint()" [style.width.px]="size()" [style.height.px]="size()" [style.font-size.px]="size() * 0.36" aria-hidden="true">{{ letters() }}</span>`,
})
export class Avatar {
  readonly name = input.required<string>();
  readonly id = input(0);
  readonly size = input(36);
  protected readonly letters = computed(() => initials(this.name()));
  protected readonly tint = computed(() => avatarClass(this.id()));
}

/** A check type's icon in its tinted tile. */
@Component({
  selector: 'app-check-tile',
  imports: [NgIcon],
  template: `<span class="tile" [style.width.px]="size()" [style.height.px]="size()" [style.background]="meta().tile" [style.border-radius.px]="size() * 0.28" [attr.title]="meta().label"><ng-icon [name]="meta().icon" [size]="'' + Math.round(size() * 0.5)" [style.color]="meta().ink" /></span>`,
})
export class CheckTile {
  readonly type = input.required<CheckType | CheckTypeMeta>();
  readonly size = input(32);
  protected readonly Math = Math;
  protected readonly meta = computed(() => {
    const t = this.type();
    return typeof t === 'string' ? CHECK_TYPES.find(c => c.key === t)! : t;
  });
}

/** One dot per check type the lot asks for, coloured by that check's status. */
@Component({
  selector: 'app-check-dots',
  template: `
    <span class="inline-flex items-center gap-1.5">
      @for (t of types(); track t.key) {
        @let s = checks()[t.key] ?? 'not_started';
        <span class="size-2.5 rounded-full" [class]="dot(s)" [attr.title]="t.label + ': ' + label(s)"></span>
      }
    </span>
  `,
})
export class CheckDots {
  readonly types = input.required<readonly CheckTypeMeta[]>();
  readonly checks = input<Partial<Record<CheckType, CheckStatus>>>({});
  protected dot(s: CheckStatus): string {
    return STATUS_DOT[s] ?? STATUS_DOT.not_started;
  }
  protected label(s: CheckStatus): string {
    return CHECK_STATUS_LABELS[s] ?? s;
  }
}

export interface Segment {
  value: number;
  color: string;
  label: string;
}

/** Thin bar split into coloured segments (cleared / in progress / attention). */
@Component({
  selector: 'app-seg-bar',
  template: `
    <span class="flex w-full overflow-hidden rounded-full bg-line-soft" [style.height.px]="height()" role="img" [attr.aria-label]="aria()">
      @for (s of parts(); track s.label) {
        <span [style.width.%]="s.pct" [style.background]="s.color"></span>
      }
    </span>
  `,
})
export class SegBar {
  readonly segments = input.required<Segment[]>();
  readonly total = input.required<number>();
  readonly height = input(8);
  protected readonly parts = computed(() =>
    this.segments().map(s => ({ ...s, pct: this.total() ? (s.value / this.total()) * 100 : 0 })),
  );
  protected readonly aria = computed(() => this.segments().map(s => `${s.label} ${s.value}`).join(', '));
}

/** Donut chart from SVG circles. */
@Component({
  selector: 'app-donut',
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 120 120" role="img" [attr.aria-label]="aria()">
      <circle cx="60" cy="60" r="48" fill="none" stroke="#edf0f5" stroke-width="16" />
      @for (a of arcs(); track a.label) {
        <circle cx="60" cy="60" r="48" fill="none" [attr.stroke]="a.color" stroke-width="16"
          [attr.stroke-dasharray]="a.len + ' ' + (C - a.len)" [attr.stroke-dashoffset]="-a.offset" transform="rotate(-90 60 60)" />
      }
      <text x="60" y="58" text-anchor="middle" font-size="22" font-weight="700" fill="#172b4d">{{ center() }}</text>
      <text x="60" y="76" text-anchor="middle" font-size="10" fill="#5e6c84">{{ caption() }}</text>
    </svg>
  `,
})
export class Donut {
  readonly segments = input.required<Segment[]>();
  readonly center = input('');
  readonly caption = input('');
  readonly size = input(168);
  protected readonly C = 2 * Math.PI * 48;
  protected readonly arcs = computed(() => {
    const total = this.segments().reduce((n, s) => n + s.value, 0) || 1;
    let offset = 0;
    return this.segments()
      .filter(s => s.value > 0)
      .map(s => {
        const len = (s.value / total) * this.C;
        const arc = { ...s, len: Math.max(0, len - 1.5), offset };
        offset += len;
        return arc;
      });
  });
  protected readonly aria = computed(() => this.segments().map(s => `${s.label} ${s.value}`).join(', '));
}

/** Loading, empty and error placeholder for lists. */
@Component({
  selector: 'app-state',
  imports: [NgIcon],
  template: `
    <div class="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      @if (kind() === 'loading') {
        <ng-icon name="lucideLoaderCircle" size="26" class="animate-spin text-primary" />
        <p class="text-sm text-muted">{{ text() || 'Loading…' }}</p>
      } @else {
        <span class="tile size-14 rounded-2xl" [class]="kind() === 'error' ? 'bg-[#ffebe6] text-[#bf2600]' : 'bg-primary-soft text-primary'">
          <ng-icon [name]="kind() === 'error' ? 'lucideTriangleAlert' : icon()" size="26" />
        </span>
        <p class="max-w-sm text-sm text-muted">{{ text() }}</p>
        <ng-content />
      }
    </div>
  `,
})
export class StateBlock {
  readonly kind = input<'loading' | 'empty' | 'error'>('empty');
  readonly text = input('');
  readonly icon = input('lucideInbox');
}

/** Previous / next pager with "a–b of n". */
@Component({
  selector: 'app-pager',
  imports: [NgIcon],
  template: `
    @if (total() > 0) {
      <div class="flex items-center justify-between gap-3 border-t border-line-soft px-5 py-3 text-[13px] text-muted">
        <span>{{ from() }}–{{ to() }} of {{ total() }}</span>
        <span class="flex gap-2">
          <button type="button" class="btn btn-sm" [disabled]="page() <= 1" (click)="pageChange.emit(page() - 1)" aria-label="Previous page"><ng-icon name="lucideChevronLeft" size="16" /></button>
          <button type="button" class="btn btn-sm" [disabled]="page() >= lastPage()" (click)="pageChange.emit(page() + 1)" aria-label="Next page"><ng-icon name="lucideChevronRight" size="16" /></button>
        </span>
      </div>
    }
  `,
})
export class Pager {
  readonly page = input.required<number>();
  readonly perPage = input.required<number>();
  readonly total = input.required<number>();
  readonly lastPage = input.required<number>();
  readonly pageChange = output<number>();
  protected readonly from = computed(() => (this.page() - 1) * this.perPage() + 1);
  protected readonly to = computed(() => Math.min(this.total(), this.page() * this.perPage()));
}
