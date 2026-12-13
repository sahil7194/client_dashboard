import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { PERSONAL_SECTIONS } from '@/core/invite/invite-fields';
import { InviteFlow } from '@/core/invite/invite-flow';
import { FieldSections } from '../ui/field-sections';

@Component({
  selector: 'app-personal-step',
  imports: [FieldSections],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-field-sections [sections]="sections" [group]="flow.personal" [token]="flow.invite()!.token" idPrefix="personal" />`,
})
export class PersonalStep {
  readonly flow = inject(InviteFlow);
  readonly sections = PERSONAL_SECTIONS;
}
