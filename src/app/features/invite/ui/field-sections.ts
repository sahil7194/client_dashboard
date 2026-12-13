import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

import { type InviteSection, SECTION_ICONS } from '@/core/invite/invite-fields';
import type { FieldGroup } from '@/core/invite/invite-form';
import { Field } from './field';

/** A form's sections: an icon heading, then the fields in a one- or two-column grid. */
@Component({
  selector: 'app-field-sections',
  imports: [NgIcon, Field],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-7' },
  template: `
    @for (s of sections(); track s.title) {
      <fieldset class="m-0 min-w-0 border-0 p-0">
        <legend class="flex items-center gap-2.5 pb-4 text-base font-bold text-navy">
          <span class="flex size-[30px] items-center justify-center rounded-[9px] bg-muted text-[#42526e]">
            <ng-icon [name]="icon(s.title)" class="size-4" />
          </span>
          {{ s.title }}
        </legend>
        <div class="grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2">
          @for (f of s.fields; track f.key) {
            <app-field [field]="f" [group]="group()" [token]="token()" [idPrefix]="idPrefix()" />
          }
        </div>
      </fieldset>
    }
  `,
})
export class FieldSections {
  readonly sections = input.required<InviteSection[]>();
  readonly group = input.required<FieldGroup>();
  readonly token = input.required<string>();
  readonly idPrefix = input('f');

  icon(title: string): string {
    return SECTION_ICONS[title] ?? 'lucideFileText';
  }
}
