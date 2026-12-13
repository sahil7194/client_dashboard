import { Component, computed, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { debounceTime, forkJoin, of, switchMap } from 'rxjs';

import { type CheckStatus, groupCounts } from '@/core/constants/check-status';
import type { Employee } from '@/core/models';
import { ClientDataService } from '@/core/services/client-data.service';
import { InviteService } from '@/core/services/invite.service';
import { EmployeeTable } from '@/shared/employee-table';
import { ToastService } from '@/shared/toast';
import { Pager, StateBlock } from '@/shared/ui';

interface Tab {
  key: CheckStatus | null;
  label: string;
  count: number;
}

@Component({
  selector: 'app-employees',
  imports: [NgIcon, StateBlock, Pager, EmployeeTable],
  template: `
    <div class="flex items-center gap-3.5">
      <span class="tile hidden size-[52px] rounded-[14px] bg-[#eae6ff] sm:flex"><ng-icon name="lucideUsers" size="25" class="text-[#5243aa]" /></span>
      <div class="flex flex-col gap-1">
        <h1 class="page-title">Employees</h1>
        <p class="text-sm text-muted">Everyone across your lots, with their invite and verification status.</p>
      </div>
    </div>

    <div class="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="tablist" aria-label="Overall status">
      @for (t of tabs(); track t.label) {
        <button type="button" role="tab" [attr.aria-selected]="status() === t.key" (click)="status.set(t.key); page.set(1)"
          class="flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-[13px] font-semibold"
          [class]="status() === t.key ? 'border-navy bg-navy text-white' : 'border-line bg-white text-body hover:border-field'">
          {{ t.label }}<span class="rounded-full px-1.5 text-[11px]" [class]="status() === t.key ? 'bg-white/20' : 'bg-canvas text-muted'">{{ t.count }}</span>
        </button>
      }
    </div>

    <section class="card overflow-hidden">
      <div class="flex flex-wrap items-center gap-3 px-5 pt-4 pb-3">
        <label class="flex h-10 min-w-0 flex-1 basis-60 items-center gap-2 rounded-[10px] border border-field px-3">
          <ng-icon name="lucideSearch" size="16" class="text-muted" />
          <input class="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Search name or email" aria-label="Search employees" [value]="search()" (input)="search.set($any($event.target).value); page.set(1)" />
        </label>
        <label class="flex h-10 min-w-0 flex-1 basis-48 items-center gap-1.5 rounded-[10px] border border-field px-2.5 sm:flex-none">
          <ng-icon name="lucidePackage" size="15" class="text-muted" /><span class="sr-only">Lot</span>
          <select class="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" [value]="lot() ?? ''" (change)="lot.set(+$any($event.target).value || null); page.set(1)">
            <option value="">All lots</option>
            @for (l of lots.value() ?? []; track l.id) { <option [value]="l.id">{{ l.name }}</option> }
          </select>
        </label>
      </div>

      @if (selected().length) {
        <div class="mx-3 mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-ink px-4 py-2.5 text-sm text-white">
          <span class="font-semibold">{{ selected().length }} selected</span>
          <button type="button" class="text-[13px] text-subtle hover:text-white" (click)="selected.set([])">Clear</button>
          <span class="flex-1"></span>
          <button type="button" class="btn btn-primary btn-sm h-9" (click)="sendSelected()"><ng-icon name="lucideSend" size="15" />Send invites</button>
        </div>
      }

      @if (rows.isLoading() && !rows.hasValue()) {
        <app-state kind="loading" text="Loading employees…" />
      } @else if (rows.error()) {
        <app-state kind="error" text="Couldn’t load employees."><button class="btn" (click)="rows.reload()">Try again</button></app-state>
      } @else if (!rows.value()?.page?.items?.length) {
        <app-state icon="lucideUsers" text="No employees match these filters." />
      } @else {
        <app-employee-table [employees]="rows.value()!.page.items" [summary]="rows.value()!.summary" [showLot]="true" [selectable]="true" [(selected)]="selected" (invite)="sendOne($event)" />
        @let m = rows.value()!.page.meta;
        <app-pager [page]="m.page" [perPage]="m.per_page" [total]="m.total" [lastPage]="m.last_page" (pageChange)="page.set($event)" />
      }
    </section>
  `,
})
export class EmployeesPage {
  private readonly data = inject(ClientDataService);
  private readonly invites = inject(InviteService);
  private readonly toast = inject(ToastService);
  private readonly qp = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly search = signal(this.qp.get('search') ?? '');
  protected readonly status = signal<CheckStatus | null>((this.qp.get('status') as CheckStatus) || null);
  protected readonly lot = signal<number | null>(Number(this.qp.get('lot')) || null);
  protected readonly page = signal(1);
  protected readonly selected = signal<number[]>([]);
  private readonly searchQ = toSignal(toObservable(this.search).pipe(debounceTime(300)), { initialValue: this.search() });

  protected readonly lots = rxResource({ stream: () => this.data.lotOptions() });
  protected readonly counts = rxResource({ params: () => this.lot(), stream: ({ params }) => this.data.summary({ lot_id: params ?? undefined }) });
  protected readonly rows = rxResource({
    params: () => ({ search: this.searchQ(), status: this.status(), lot: this.lot(), page: this.page() }),
    stream: ({ params }) =>
      this.data
        .employees({ search: params.search, check_status: params.status, lot_id: params.lot, page: params.page, per_page: 20 })
        .pipe(switchMap(page => forkJoin({ page: of(page), summary: this.data.summaryFor(page.items.map(e => e.id)) }))),
  });

  protected readonly tabs = computed<Tab[]>(() => {
    const o = this.counts.value()?.overall;
    const g = groupCounts(o);
    return [
      { key: null, label: 'All', count: this.counts.value()?.employees ?? 0 },
      { key: 'not_started', label: 'Not started', count: g.notStarted },
      { key: 'initiated', label: 'Initiated', count: o?.initiated ?? 0 },
      { key: 'in_progress', label: 'In progress', count: o?.in_progress ?? 0 },
      { key: 'insufficient', label: 'Insufficient', count: o?.insufficient ?? 0 },
      { key: 'discrepancy', label: 'Discrepancy', count: o?.discrepancy ?? 0 },
      { key: 'cleared', label: 'Cleared', count: o?.cleared ?? 0 },
    ];
  });

  protected sendOne(e: Employee): void {
    this.invites.send([e]).subscribe(([s]) =>
      s.status === 'sent' ? this.toast.success(`Invite sent to ${e.email}.`) : this.toast.error(`Couldn’t send to ${e.email}: ${s.error}`),
    );
  }

  protected sendSelected(): void {
    const ids = new Set(this.selected());
    const people = (this.rows.value()?.page.items ?? []).filter(e => ids.has(e.id));
    const missing = [...ids].filter(id => !people.some(p => p.id === id));
    (missing.length ? forkJoin(missing.map(id => this.data.employee(id))) : of([]))
      .pipe(switchMap(more => this.invites.send([...people, ...more])))
      .subscribe(states => {
        this.selected.set([]);
        const failed = states.filter(s => s.status === 'failed').length;
        if (failed) this.toast.error(`Sent ${states.length - failed}; ${failed} failed.`);
        else this.toast.success(`Sent ${states.length} invite${states.length === 1 ? '' : 's'}.`);
      });
  }
}
