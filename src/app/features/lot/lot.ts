import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { debounceTime, forkJoin, map, of, switchMap } from 'rxjs';

import { CHECK_STATUS_LABELS, type CheckStatus, groupCounts } from '@/core/constants/check-status';
import { lotCheckTypes } from '@/core/constants/check-types';
import type { Employee } from '@/core/models';
import { ClientDataService } from '@/core/services/client-data.service';
import { fmtDate } from '@/core/services/export';
import { InviteService } from '@/core/services/invite.service';
import { EmployeeTable } from '@/shared/employee-table';
import { ToastService } from '@/shared/toast';
import { CheckTile, Pager, StateBlock } from '@/shared/ui';
import { AddEmployeeDialog } from './add-employee';

@Component({
  selector: 'app-lot',
  imports: [RouterLink, NgIcon, CheckTile, StateBlock, Pager, EmployeeTable, AddEmployeeDialog],
  template: `
    <nav aria-label="Breadcrumb" class="flex items-center gap-1.5 text-[13px] text-muted">
      <a routerLink="/lots" class="inline-flex items-center gap-1 text-muted hover:text-navy"><ng-icon name="lucideChevronLeft" size="15" />Lots</a>
      <span aria-hidden="true">/</span><span class="truncate font-semibold text-navy">{{ lot.value()?.name || '…' }}</span>
    </nav>

    @if (lot.error()) {
      <div class="card"><app-state kind="error" text="Couldn’t load this lot. It may have been removed." /></div>
    } @else if (lot.value(); as l) {
      <!-- Header -->
      <section class="card relative overflow-hidden p-5 lg:p-6">
        <svg class="pointer-events-none absolute -top-10 -right-10 hidden sm:block" width="220" height="220" viewBox="0 0 220 220" aria-hidden="true"><circle cx="150" cy="70" r="90" fill="#e9f2ff" /><circle cx="70" cy="160" r="40" fill="#f0edff" /></svg>
        <div class="relative flex flex-wrap items-start justify-between gap-5">
          <div class="flex min-w-0 flex-col gap-3">
            <div class="flex flex-wrap items-center gap-2.5">
              <h1 class="page-title">{{ l.name }}</h1>
              <span class="chip" [class]="l.is_active ? 'bg-[#e3fcef] text-[#006644]' : 'bg-[#f4f5f7] text-[#42526e]'">{{ l.is_active ? 'Active' : 'Closed' }}</span>
            </div>
            <p class="flex items-center gap-1.5 text-[13px] text-muted"><ng-icon name="lucideCalendar" size="14" />Started {{ date(l.created_at) }}</p>
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-xs font-semibold text-muted">Checks in this lot:</span>
              @for (t of types(); track t.key) {
                <span class="inline-flex items-center gap-1.5 rounded-full border border-line bg-white py-0.5 ps-0.5 pe-2.5 text-xs font-semibold"><app-check-tile [type]="t" [size]="22" />{{ t.label }}</span>
              } @empty { <span class="text-xs text-muted">None set yet</span> }
            </div>
          </div>
          <div class="flex w-full gap-2 sm:w-auto">
            <a routerLink="/reports" [queryParams]="{ lot: l.id }" class="btn flex-1 sm:flex-none"><ng-icon name="lucideDownload" size="17" />Report</a>
            <button type="button" class="btn btn-primary flex-1 sm:flex-none" [disabled]="!l.is_active" (click)="adding.set(true)"><ng-icon name="lucideUserPlus" size="17" />Add employees</button>
          </div>
        </div>
      </section>

      <!-- Status cards -->
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        @for (s of stats(); track s.label) {
          <button type="button" class="card flex items-center gap-3 p-4 text-left transition-shadow hover:shadow-md" [class.!border-primary]="status() === s.key" (click)="setStatus(s.key)">
            <span class="tile size-10" [style.background]="s.tile"><ng-icon [name]="s.icon" size="19" [style.color]="s.ink" /></span>
            <span class="flex flex-col"><span class="text-xl font-bold">{{ s.value }}</span><span class="text-xs text-muted">{{ s.label }}</span></span>
          </button>
        }
      </div>

      <!-- Employees -->
      <section class="card overflow-hidden">
        <div class="flex flex-wrap items-center gap-3 px-5 pt-4 pb-3">
          <h2 class="flex-1 basis-40 text-[17px] font-bold">Employees</h2>
          <label class="flex h-10 min-w-0 flex-1 basis-52 items-center gap-2 rounded-[10px] border border-field px-3 sm:max-w-xs">
            <ng-icon name="lucideSearch" size="16" class="text-muted" />
            <input class="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Search name or email" aria-label="Search employees" (input)="search.set($any($event.target).value); page.set(1)" />
          </label>
          <label class="flex h-10 items-center gap-1.5 rounded-[10px] border border-field px-2.5">
            <ng-icon name="lucideFunnel" size="15" class="text-muted" /><span class="sr-only">Status</span>
            <select class="h-full bg-transparent text-sm outline-none" [value]="status() ?? ''" (change)="setStatus($any($event.target).value || null)">
              <option value="">Any status</option>
              @for (o of statusOptions; track o.key) { <option [value]="o.key">{{ o.label }}</option> }
            </select>
          </label>
        </div>

        @if (selected().length) {
          <div class="mx-3 mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-ink px-4 py-2.5 text-sm text-white">
            <span class="font-semibold">{{ selected().length }} selected</span>
            <button type="button" class="text-[13px] text-subtle hover:text-white" (click)="selected.set([])">Clear</button>
            <span class="flex-1"></span>
            <button type="button" class="btn btn-primary btn-sm h-9" [disabled]="sending()" (click)="sendSelected()">
              <ng-icon [name]="sending() ? 'lucideLoaderCircle' : 'lucideSend'" size="15" [class.animate-spin]="sending()" />Send {{ selected().length }} invite{{ selected().length === 1 ? '' : 's' }}
            </button>
          </div>
        }

        @if (rows.isLoading() && !rows.hasValue()) {
          <app-state kind="loading" text="Loading employees…" />
        } @else if (rows.error()) {
          <app-state kind="error" text="Couldn’t load the employees."><button class="btn" (click)="rows.reload()">Try again</button></app-state>
        } @else if (!rows.value()?.page?.items?.length) {
          <app-state icon="lucideUsers" [text]="search() || status() ? 'No employees match these filters.' : 'No employees in this lot yet.'">
            @if (!search() && !status() && l.is_active) { <button class="btn btn-primary" (click)="adding.set(true)"><ng-icon name="lucideUserPlus" size="17" />Add the first one</button> }
          </app-state>
        } @else {
          <app-employee-table [employees]="rows.value()!.page.items" [summary]="rows.value()!.summary" [types]="types().length ? types() : null"
            [selectable]="true" [(selected)]="selected" (invite)="sendOne($event)" />
          <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line-soft px-5 py-3 text-xs text-muted">
            @for (d of legend; track d.label) { <span class="inline-flex items-center gap-1.5"><span class="size-2.5 rounded-full" [class]="d.cls"></span>{{ d.label }}</span> }
          </div>
          @let m = rows.value()!.page.meta;
          <app-pager [page]="m.page" [perPage]="m.per_page" [total]="m.total" [lastPage]="m.last_page" (pageChange)="page.set($event)" />
        }
      </section>

      @if (adding()) {
        <app-add-employee [lot]="l" (closed)="closeAdd($event)" />
      }
    } @else {
      <div class="card"><app-state kind="loading" text="Loading lot…" /></div>
    }
  `,
})
export class LotPage {
  private readonly data = inject(ClientDataService);
  private readonly invites = inject(InviteService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly id = input.required<string>();
  private readonly lotId = computed(() => Number(this.id()));

  protected readonly adding = signal(this.route.snapshot.queryParamMap.has('add'));
  protected readonly search = signal('');
  protected readonly status = signal<CheckStatus | null>(null);
  protected readonly page = signal(1);
  protected readonly selected = signal<number[]>([]);
  protected readonly sending = signal(false);
  private readonly searchQ = toSignal(toObservable(this.search).pipe(debounceTime(300)), { initialValue: '' });

  protected readonly lot = rxResource({ params: () => this.lotId(), stream: ({ params }) => this.data.lot(params) });
  protected readonly counts = rxResource({ params: () => this.lotId(), stream: ({ params }) => this.data.summary({ lot_id: params }) });
  protected readonly rows = rxResource({
    params: () => ({ lot: this.lotId(), search: this.searchQ(), status: this.status(), page: this.page() }),
    stream: ({ params }) =>
      this.data.employees({ lot_id: params.lot, search: params.search, check_status: params.status, page: params.page, per_page: 20 }).pipe(
        switchMap(page =>
          forkJoin({
            page: of(page),
            summary: this.data.summaryFor(page.items.map(e => e.id), { lot_id: params.lot }),
          }),
        ),
      ),
  });

  protected readonly types = computed(() => lotCheckTypes(this.lot.value()?.settings));

  protected readonly stats = computed(() => {
    const g = groupCounts(this.counts.value()?.overall);
    const total = this.counts.value()?.employees ?? 0;
    return [
      { key: null, label: 'Employees', value: total, icon: 'lucideUsers', tile: '#e9f2ff', ink: '#0065ff' },
      { key: 'in_progress' as CheckStatus, label: 'In progress', value: g.progress, icon: 'lucideRefreshCw', tile: '#e6fcff', ink: '#00849a' },
      { key: 'insufficient' as CheckStatus, label: 'Needs attention', value: g.attention, icon: 'lucideTriangleAlert', tile: '#fff4e0', ink: '#b76e00' },
      { key: 'cleared' as CheckStatus, label: 'Cleared', value: g.cleared, icon: 'lucideCircleCheck', tile: '#e3fcef', ink: '#00875a' },
    ];
  });

  protected readonly statusOptions = (Object.keys(CHECK_STATUS_LABELS) as CheckStatus[]).map(k => ({ key: k, label: CHECK_STATUS_LABELS[k] }));
  protected readonly legend = [
    { label: 'Not started', cls: 'border-[1.5px] border-[#c1c7d0]' },
    { label: 'Initiated', cls: 'bg-[#97a0af]' },
    { label: 'In progress', cls: 'bg-[#0065ff]' },
    { label: 'Insufficient', cls: 'bg-[#ff991f]' },
    { label: 'Discrepancy', cls: 'bg-[#de350b]' },
    { label: 'Cleared', cls: 'bg-[#36b37e]' },
  ];

  constructor() {
    // Drop ?add=1 once the dialog has opened, so a reload doesn't reopen it.
    effect(() => {
      if (this.adding() && this.route.snapshot.queryParamMap.has('add')) {
        this.router.navigate([], { queryParams: { add: null }, queryParamsHandling: 'merge', replaceUrl: true });
      }
    });
  }

  protected setStatus(s: CheckStatus | null): void {
    this.status.set(this.status() === s ? null : s);
    this.page.set(1);
  }

  protected closeAdd(added: boolean): void {
    this.adding.set(false);
    if (added) {
      this.rows.reload();
      this.counts.reload();
    }
  }

  protected sendOne(e: Employee): void {
    this.invites.send([e]).subscribe(([s]) =>
      s.status === 'sent' ? this.toast.success(`Invite sent to ${e.email}.`) : this.toast.error(`Couldn’t send to ${e.email}: ${s.error}`),
    );
  }

  protected sendSelected(): void {
    const ids = new Set(this.selected());
    const people = (this.rows.value()?.page.items ?? []).filter(e => ids.has(e.id));
    // Selections on other pages: fetch them so every selected employee gets the invite.
    const missing = [...ids].filter(id => !people.some(p => p.id === id));
    this.sending.set(true);
    const all$ = missing.length
      ? forkJoin(missing.map(id => this.data.employee(id))).pipe(map(more => [...people, ...more]))
      : of(people);
    all$.pipe(switchMap(list => this.invites.send(list))).subscribe({
      next: states => {
        this.sending.set(false);
        this.selected.set([]);
        const failed = states.filter(s => s.status === 'failed').length;
        const sent = states.length - failed;
        if (failed) this.toast.error(`Sent ${sent} invite${sent === 1 ? '' : 's'}; ${failed} failed. See the Invites page.`);
        else this.toast.success(`Sent ${sent} invite${sent === 1 ? '' : 's'}.`);
      },
      error: () => {
        this.sending.set(false);
        this.toast.error('Couldn’t send the invites. Try again.');
      },
    });
  }

  protected date = fmtDate;
}
