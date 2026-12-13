import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { map, type OperatorFunction } from 'rxjs';

import type { Page } from '@/core/api/api.types';

import { CHECK_TYPES, type CheckType, isCheckType } from '@/core/constants/check-types';
import type { CheckRecord, RecentCheck } from '@/core/models';
import { ClientDataService } from '@/core/services/client-data.service';
import { fmtDate } from '@/core/services/export';
import { CheckTile, Chip, Pager, StateBlock } from '@/shared/ui';

/** Check records by type, from `/api/<type>-verifications`, or the latest of every type. */
@Component({
  selector: 'app-verifications',
  imports: [RouterLink, NgIcon, CheckTile, Chip, StateBlock, Pager],
  template: `
    <div class="flex items-center gap-3.5">
      <span class="tile hidden size-[52px] rounded-[14px] bg-[#e3fcef] sm:flex"><ng-icon name="lucideShieldCheck" size="25" class="text-[#00875a]" /></span>
      <div class="flex flex-col gap-1">
        <h1 class="page-title">Verifications</h1>
        <p class="text-sm text-muted">Every check across your lots. Pick a check type to see all of its records.</p>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-9" role="group" aria-label="Check type">
      @for (t of cards(); track t.key) {
        <button type="button" [attr.aria-pressed]="type() === t.key" (click)="pick(t.key)"
          class="flex flex-col items-start gap-2 rounded-2xl bg-white p-3 text-left transition-shadow"
          [class]="type() === t.key ? 'border-2 border-primary shadow-[0_4px_14px_rgba(0,101,255,0.15)]' : 'm-px border border-line hover:shadow-sm'">
          @if (t.key === 'all') {
            <span class="tile size-[34px] rounded-[10px] bg-primary-soft"><ng-icon name="lucideShieldCheck" size="17" class="text-primary-hover" /></span>
          } @else {
            <app-check-tile [type]="t.key" [size]="34" />
          }
          <span class="text-sm font-semibold">{{ t.label }}</span>
          <span class="h-[5px] w-full rounded-full bg-line-soft"><span class="block h-[5px] rounded-full" [style.width.%]="t.pct" [style.background]="t.bar"></span></span>
          <span class="text-xs text-muted">{{ t.cleared }} / {{ t.total }} cleared</span>
        </button>
      }
    </div>

    <section class="card overflow-hidden">
      <div class="flex flex-wrap items-center gap-3 px-5 pt-4 pb-3">
        <h2 class="flex-1 basis-48 text-[17px] font-bold">{{ heading() }}</h2>
        @if (type() !== 'all') {
          <label class="flex h-10 min-w-0 items-center gap-1.5 rounded-[10px] border border-field px-2.5">
            <ng-icon name="lucideFunnel" size="15" class="text-muted" /><span class="sr-only">Status</span>
            <select class="h-full bg-transparent text-sm outline-none" [value]="statusId() ?? ''" (change)="statusId.set(+$any($event.target).value || null); page.set(1)">
              <option value="">Any status</option>
              @for (s of statuses.value() ?? []; track s.id) { <option [value]="s.id">{{ s.name }}</option> }
            </select>
          </label>
        }
      </div>

      @if (rows.isLoading() && !rows.hasValue()) {
        <app-state kind="loading" text="Loading checks…" />
      } @else if (rows.error()) {
        <app-state kind="error" text="Couldn’t load the checks."><button class="btn" (click)="rows.reload()">Try again</button></app-state>
      } @else if (!rows.value()?.items?.length) {
        <app-state icon="lucideShieldCheck" text="No checks here yet." />
      } @else {
        <div class="hidden overflow-x-auto md:block">
          <table class="w-full min-w-[720px] border-collapse text-sm">
            <thead><tr>
              <th class="th w-[30%]" scope="col">Employee</th>
              <th class="th w-[18%]" scope="col">Check</th>
              <th class="th w-[15%]" scope="col">Status</th>
              <th class="th w-[13%]" scope="col">Started</th>
              <th class="th w-[20%]" scope="col">Remarks</th>
              <th class="th w-[4%]" scope="col"><span class="sr-only">Open</span></th>
            </tr></thead>
            <tbody>
              @for (r of rows.value()!.items; track r.type + r.id) {
                <tr class="hover:bg-[#fafbfd]">
                  <th scope="row" class="td text-left"><a [routerLink]="['/employees', r.employee.id]" class="flex flex-col text-navy"><span class="font-semibold">{{ r.employee.name }}</span>@if (r.lot) { <span class="text-[13px] font-normal text-muted">{{ r.lot }}</span> }</a></th>
                  <td class="td"><span class="inline-flex items-center gap-2"><app-check-tile [type]="r.type" [size]="28" />{{ label(r.type) }}</span></td>
                  <td class="td"><app-chip [label]="r.status" /></td>
                  <td class="td text-body">{{ date(r.initiated_at) }}</td>
                  <td class="td text-[13px] text-body"><span class="line-clamp-2">{{ r.remark || '—' }}</span></td>
                  <td class="td text-end"><a [routerLink]="['/employees', r.employee.id]" class="inline-flex text-subtle hover:text-navy" [attr.aria-label]="'Open ' + r.employee.name"><ng-icon name="lucideChevronRight" size="18" /></a></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <ul class="md:hidden">
          @for (r of rows.value()!.items; track r.type + r.id) {
            <li>
              <a [routerLink]="['/employees', r.employee.id]" class="flex gap-3 border-t border-line-soft px-4 py-3.5 text-navy first:border-t-0">
                <app-check-tile [type]="r.type" [size]="40" />
                <span class="flex min-w-0 flex-1 flex-col gap-1">
                  <span class="flex items-center justify-between gap-2"><span class="truncate text-[15px] font-semibold">{{ r.employee.name }}</span><app-chip [label]="r.status" /></span>
                  <span class="truncate text-[13px] text-body">{{ label(r.type) }} · {{ r.remark || date(r.initiated_at) }}</span>
                </span>
              </a>
            </li>
          }
        </ul>
        @if (rows.value()!.meta; as m) {
          <app-pager [page]="m.page" [perPage]="m.per_page" [total]="m.total" [lastPage]="m.last_page" (pageChange)="page.set($event)" />
        }
      }
    </section>
  `,
})
export class VerificationsPage {
  private readonly data = inject(ClientDataService);
  private readonly qp = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly type = signal<CheckType | 'all'>(isCheckType(this.qp.get('type') ?? '') ? (this.qp.get('type') as CheckType) : 'all');
  protected readonly statusId = signal<number | null>(null);
  protected readonly page = signal(1);

  protected readonly dash = rxResource({ stream: () => this.data.dashboard() });
  protected readonly statuses = rxResource({ stream: () => this.data.statuses() });

  protected readonly rows = rxResource({
    params: () => ({ type: this.type(), status: this.statusId(), page: this.page() }),
    stream: ({ params }) =>
      params.type === 'all'
        ? this.data.recent(50).pipe(
            mapRows(list =>
              list.map(r => ({
                id: r.id,
                type: r.type,
                employee: { id: r.employee.id, name: [r.employee.first_name, r.employee.last_name].filter(Boolean).join(' ') },
                lot: r.employee.lot?.name ?? '',
                status: r.verification_status.name,
                initiated_at: r.initiated_at,
                remark: r.client_review ?? '',
              })),
            ),
          )
        : this.data.checks(params.type, { verification_status_id: params.status, page: params.page, per_page: 20 }).pipe(
            mapPage(params.type),
          ),
  });

  protected readonly cards = computed(() => {
    const by = this.dash.value()?.by_type ?? [];
    const total = by.reduce((n, r) => n + r.total, 0);
    const cleared = by.reduce((n, r) => n + r.cleared, 0);
    return [
      { key: 'all' as const, label: 'All checks', total, cleared, pct: total ? (cleared / total) * 100 : 0, bar: '#0065ff' },
      ...CHECK_TYPES.map(t => {
        const r = by.find(x => x.type === t.key);
        const tot = r?.total ?? 0;
        const cl = r?.cleared ?? 0;
        return { key: t.key, label: t.label, total: tot, cleared: cl, pct: tot ? (cl / tot) * 100 : 0, bar: t.bar };
      }),
    ];
  });

  protected readonly heading = computed(() => (this.type() === 'all' ? 'Latest checks' : `${this.label(this.type() as CheckType)} checks`));

  protected pick(t: CheckType | 'all'): void {
    this.type.set(t);
    this.statusId.set(null);
    this.page.set(1);
  }
  protected label(t: CheckType): string {
    return CHECK_TYPES.find(c => c.key === t)?.label ?? t;
  }
  protected date = fmtDate;
}


interface Rows {
  items: Row[];
  meta: Page<CheckRecord>['meta'] | null;
}

interface Row {
  id: number;
  type: CheckType;
  employee: { id: number; name: string };
  lot: string;
  status: string;
  initiated_at: string | null;
  remark: string;
}

function mapRows(fn: (l: RecentCheck[]) => Row[]): OperatorFunction<RecentCheck[], Rows> {
  return map(l => ({ items: fn(l), meta: null as Page<CheckRecord>['meta'] | null }));
}

function mapPage(type: CheckType): OperatorFunction<Page<CheckRecord>, Rows> {
  return map(p => ({
    meta: p.meta,
    items: p.items.map(r => ({
      id: r.id,
      type,
      employee: { id: r.employee?.id ?? 0, name: r.employee?.name ?? '—' },
      lot: '',
      status: r.verification_status?.name ?? '—',
      initiated_at: r.initiated_at,
      remark: r.client_review ?? '',
    })),
  }));
}
