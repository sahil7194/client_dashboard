import { Component, computed, inject, input, model, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';

import type { CheckStatus } from '@/core/constants/check-status';
import { CHECK_TYPES, type CheckType, type CheckTypeMeta } from '@/core/constants/check-types';
import { type Employee, fullName, type VerificationSummary } from '@/core/models';
import { fmtDateTime } from '@/core/services/export';
import { INVITE_LABELS, InviteService } from '@/core/services/invite.service';
import { Avatar, CheckDots, Chip } from './ui';

type Item = VerificationSummary['items'][number];

/**
 * Employees with their invite state and per-check dots: a table on tablet and desktop,
 * a card list on phones. Optional row selection for bulk invites.
 */
@Component({
  selector: 'app-employee-table',
  imports: [RouterLink, NgIcon, Avatar, Chip, CheckDots],
  template: `
    <!-- Tablet / desktop -->
    <div class="hidden overflow-x-auto md:block">
      <table class="w-full min-w-[760px] border-collapse text-sm">
        <thead>
          <tr>
            @if (selectable()) {
              <th class="th w-[4%]" scope="col"><input type="checkbox" class="size-4 accent-primary" [checked]="allOn()" [indeterminate]="someOn()" (change)="toggleAll()" aria-label="Select all on this page" /></th>
            }
            <th class="th w-[30%]" scope="col">Employee</th>
            @if (showLot()) { <th class="th w-[16%]" scope="col">Lot</th> }
            <th class="th w-[16%]" scope="col">Invite</th>
            <th class="th w-[18%]" scope="col">Checks</th>
            <th class="th w-[13%]" scope="col">Overall</th>
            <th class="th w-[7%]" scope="col"><span class="sr-only">Actions</span></th>
          </tr>
        </thead>
        <tbody>
          @for (e of employees(); track e.id) {
            @let inv = invites.stateOf(e.id);
            @let item = byId().get(e.id);
            <tr class="hover:bg-[#fafbfd]" [class.bg-primary-soft]="isOn(e.id)">
              @if (selectable()) {
                <td class="td"><input type="checkbox" class="size-4 accent-primary" [checked]="isOn(e.id)" (change)="toggle(e.id)" [attr.aria-label]="'Select ' + name(e)" /></td>
              }
              <th class="td text-left font-normal" scope="row">
                <a [routerLink]="['/employees', e.id]" class="flex items-center gap-3 text-navy">
                  <app-avatar [name]="name(e)" [id]="e.id" />
                  <span class="flex min-w-0 flex-col">
                    <span class="truncate font-semibold">{{ name(e) }}</span>
                    <span class="truncate text-[13px] text-muted">{{ e.email }}</span>
                  </span>
                </a>
              </th>
              @if (showLot()) { <td class="td text-body">{{ e.lot?.name || '—' }}</td> }
              <td class="td">
                <span class="flex flex-col items-start gap-1">
                  <app-chip [label]="label(inv.status)" />
                  @if (inv.last_sent_at) { <span class="text-xs text-muted">{{ when(inv.last_sent_at) }}</span> }
                </span>
              </td>
              <td class="td">
                @if (item) { <app-check-dots [types]="typesFor(item)" [checks]="checksOf(item)" /> } @else { <span class="text-muted">…</span> }
              </td>
              <td class="td">@if (item) { <app-chip [status]="item.overall" /> }</td>
              <td class="td text-end">
                <span class="inline-flex gap-1">
                  <button type="button" class="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-primary-soft hover:text-primary" (click)="invite.emit(e)" [attr.aria-label]="(inv.status === 'not_sent' ? 'Send invite to ' : 'Resend invite to ') + name(e)" [title]="inv.status === 'not_sent' ? 'Send invite' : 'Resend invite'">
                    <ng-icon [name]="inv.status === 'not_sent' ? 'lucideSend' : 'lucideRefreshCw'" size="16" />
                  </button>
                  <a [routerLink]="['/employees', e.id]" class="flex size-8 items-center justify-center rounded-lg text-muted hover:bg-canvas" [attr.aria-label]="'Open ' + name(e)"><ng-icon name="lucideChevronRight" size="17" /></a>
                </span>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>

    <!-- Phone -->
    <ul class="flex flex-col md:hidden">
      @for (e of employees(); track e.id) {
        @let inv = invites.stateOf(e.id);
        @let item = byId().get(e.id);
        <li class="flex items-center gap-3 border-t border-line-soft px-4 py-3.5 first:border-t-0" [class.bg-primary-soft]="isOn(e.id)">
          @if (selectable()) {
            <input type="checkbox" class="size-4 shrink-0 accent-primary" [checked]="isOn(e.id)" (change)="toggle(e.id)" [attr.aria-label]="'Select ' + name(e)" />
          }
          <a [routerLink]="['/employees', e.id]" class="flex min-w-0 flex-1 items-center gap-3 text-navy">
            <app-avatar [name]="name(e)" [id]="e.id" [size]="40" />
            <span class="flex min-w-0 flex-1 flex-col gap-1">
              <span class="flex items-center justify-between gap-2"><span class="truncate text-[15px] font-semibold">{{ name(e) }}</span>@if (item) { <app-chip [status]="item.overall" /> }</span>
              <span class="flex items-center justify-between gap-2 text-xs text-muted">
                <span class="truncate">{{ showLot() ? (e.lot?.name || 'No lot') : e.email }}</span>
                @if (item) { <app-check-dots [types]="typesFor(item)" [checks]="checksOf(item)" /> }
              </span>
              <span class="text-xs" [class]="inv.status === 'failed' ? 'text-[#bf2600]' : 'text-muted'">Invite: {{ label(inv.status) }}</span>
            </span>
          </a>
        </li>
      }
    </ul>
  `,
})
export class EmployeeTable {
  protected readonly invites = inject(InviteService);

  readonly employees = input.required<Employee[]>();
  readonly summary = input<Item[]>([]);
  /** Check types to show dots for; by default the ones each employee has records of. */
  readonly types = input<readonly CheckTypeMeta[] | null>(null);
  readonly showLot = input(false);
  readonly selectable = input(false);
  readonly selected = model<number[]>([]);
  readonly invite = output<Employee>();

  protected readonly byId = computed(() => new Map(this.summary().map(i => [i.employee_id, i])));
  private readonly onSet = computed(() => new Set(this.selected()));
  protected readonly allOn = computed(() => this.employees().length > 0 && this.employees().every(e => this.onSet().has(e.id)));
  protected readonly someOn = computed(() => !this.allOn() && this.employees().some(e => this.onSet().has(e.id)));

  protected isOn(id: number): boolean {
    return this.onSet().has(id);
  }
  protected toggle(id: number): void {
    this.selected.update(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  }
  protected toggleAll(): void {
    const ids = this.employees().map(e => e.id);
    this.selected.update(s => (this.allOn() ? s.filter(x => !ids.includes(x)) : [...new Set([...s, ...ids])]));
  }
  protected typesFor(item: Item): readonly CheckTypeMeta[] {
    return this.types() ?? CHECK_TYPES.filter(t => t.key in item.checks);
  }
  protected checksOf(item: Item): Partial<Record<CheckType, CheckStatus>> {
    return item.checks;
  }
  protected name = fullName;
  protected when = fmtDateTime;
  protected label(s: keyof typeof INVITE_LABELS): string {
    return INVITE_LABELS[s];
  }
}
