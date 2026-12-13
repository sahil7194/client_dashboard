import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

/** The shield mark and "BGV Verify" wordmark. */
@Component({
  selector: 'app-brand',
  imports: [NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="flex items-center gap-2.5">
      <span class="flex size-9 items-center justify-center rounded-[11px] bg-primary text-white shadow-[0_4px_12px_rgba(0,101,255,0.3)] sm:size-[38px]">
        <ng-icon name="lucideShieldCheck" class="size-5" />
      </span>
      <span class="text-base font-extrabold tracking-tight sm:text-[17px]" [class]="inverse() ? 'text-white' : 'text-navy'">
        BGV <span class="font-medium" [class]="inverse() ? 'text-[#b3d4ff]' : 'text-muted-foreground'">Verify</span>
      </span>
    </span>
  `,
})
export class Brand {
  /** White text, for the navy band. */
  readonly inverse = input(false);
}
