import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Faint repeating shields behind the navy header band. */
@Component({
  selector: 'app-shield-pattern',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'pointer-events-none absolute inset-0 overflow-hidden', 'aria-hidden': 'true' },
  template: `
    <svg class="absolute inset-0 size-full opacity-[0.07]">
      <defs>
        <pattern id="shields" width="56" height="56" patternUnits="userSpaceOnUse">
          <path d="M28 10l12 4.5v8.5c0 8-5.2 13.8-12 16-6.8-2.2-12-8-12-16v-8.5z" fill="none" stroke="#fff" stroke-width="1.6" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#shields)" />
    </svg>
    <div class="absolute -top-24 -right-24 size-[360px] rounded-full bg-primary/30 blur-3xl"></div>
    <div class="absolute -bottom-32 left-1/4 size-[300px] rounded-full bg-[#36b37e]/10 blur-3xl"></div>
  `,
})
export class ShieldPattern {}
