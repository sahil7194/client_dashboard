import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

import { InviteFlow } from '@/core/invite/invite-flow';

/** Vertical timeline of steps with coloured icon tiles; the desktop rail and the mobile sheet. */
@Component({
  selector: 'app-step-list',
  imports: [NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="m-0 flex list-none flex-col p-0">
      @for (s of rows(); track s.key; let last = $last) {
        <li class="flex flex-col">
          <button
            type="button"
            class="flex items-center gap-3 rounded-xl p-2 text-start transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none enabled:hover:bg-surface-subtle disabled:cursor-default"
            [style.background]="s.current ? '#f4f8ff' : null"
            [disabled]="!s.open"
            [attr.aria-current]="s.current ? 'step' : null"
            (click)="open(s.i)"
          >
            <span
              class="relative flex size-10 shrink-0 items-center justify-center rounded-[11px]"
              [class]="s.upcoming ? 'bg-muted text-[#97a0af]' : s.tileClass + ' ' + s.iconClass"
              [class.step-ring]="s.current"
            >
              <ng-icon [name]="s.icon" class="size-5" />
              @if (s.done) {
                <span class="absolute -right-1.5 -bottom-1.5 flex size-[18px] items-center justify-center rounded-full border-2 border-white bg-[#36b37e] text-white">
                  <ng-icon name="lucideCheck" class="size-2.5" strokeWidth="4" />
                </span>
              }
            </span>
            <span class="flex min-w-0 flex-1 flex-col leading-tight">
              <span class="text-sm font-bold" [class]="s.upcoming ? 'text-muted-foreground' : 'text-navy'">{{ s.title }}</span>
              <span class="mt-0.5 text-xs" [class]="s.done ? 'text-[#00875a]' : s.current ? 'text-accent-foreground' : 'text-muted-foreground'">
                {{ s.sub }}
              </span>
            </span>
            @if (chevrons() && s.open) {
              <ng-icon name="lucideChevronRight" class="size-[18px] text-[#97a0af]" />
            }
          </button>
          @if (!last) {
            <span aria-hidden="true" class="ms-7 h-2.5 w-0.5 rounded-sm" [class]="s.done ? 'bg-[#79f2c0]' : 'bg-border'"></span>
          }
        </li>
      }
    </ol>
  `,
  styles: `
    .step-ring {
      box-shadow:
        0 0 0 3px #fff,
        0 0 0 5px #4c9aff;
    }
  `,
})
export class StepList {
  readonly flow = inject(InviteFlow);
  /** Emitted after a step is opened, so a sheet can close. */
  readonly opened = output<void>();
  /** Show a chevron per row (mobile sheet). */
  readonly chevrons = input(false);

  readonly rows = computed(() => {
    const index = this.flow.index();
    const complete = this.flow.complete();
    const last = this.flow.steps().length - 1;
    return this.flow.steps().map((s, i) => {
      const current = i === index;
      const done = complete[i] && i <= this.flow.reached() && !current;
      const open = this.flow.canOpen(i);
      return {
        ...s,
        i,
        current,
        done,
        open,
        upcoming: !current && !done && !open,
        sub: current ? 'In progress' : done ? 'Done' : i === last ? (this.flow.allDone() ? 'Ready' : 'Unlocks when all steps are done') : open ? 'Started' : 'Not started',
      };
    });
  });

  open(i: number): void {
    this.flow.goTo(i);
    this.opened.emit();
  }
}
