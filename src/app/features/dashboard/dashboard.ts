import { DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';

import { AuthService } from '@/core/auth/auth.service';
import { groupCounts } from '@/core/constants/check-status';
import { CHECK_TYPES, checkType } from '@/core/constants/check-types';
import { fullName } from '@/core/models';
import { ClientDataService } from '@/core/services/client-data.service';
import { fmtDate } from '@/core/services/export';
import { CheckTile, Chip, Donut, type Segment, SegBar, StateBlock } from '@/shared/ui';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, NgIcon, DecimalPipe, Donut, SegBar, CheckTile, Chip, StateBlock],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="flex flex-col gap-1">
        <p class="text-sm font-medium text-muted">{{ greeting }}, {{ firstName() }}</p>
        <h1 class="page-title">Verification overview</h1>
      </div>
      <div class="flex w-full gap-2 sm:w-auto">
        <a routerLink="/reports" class="btn flex-1 sm:flex-none"><ng-icon name="lucideDownload" size="17" />Reports</a>
        <a routerLink="/lots" class="btn btn-primary flex-1 sm:flex-none"><ng-icon name="lucideUserPlus" size="17" />Add employees</a>
      </div>
    </div>

    <!-- KPI cards -->
    <div class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5 xl:gap-4">
      @for (k of kpis(); track k.label) {
        <a [routerLink]="k.link" [queryParams]="k.query" class="card group flex flex-col gap-3 p-4 text-navy transition-shadow hover:shadow-[0_8px_24px_rgba(9,30,66,0.1)] lg:p-5">
          <span class="flex items-center justify-between">
            <span class="tile size-10" [style.background]="k.tile"><ng-icon [name]="k.icon" size="19" [style.color]="k.ink" /></span>
            <svg width="56" height="22" viewBox="0 0 56 22" aria-hidden="true" class="hidden sm:block"><polyline [attr.points]="k.spark" fill="none" [attr.stroke]="k.ink" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".7" /></svg>
          </span>
          <span class="flex flex-col">
            <span class="text-2xl font-bold tracking-tight lg:text-[28px]">{{ k.value | number }}</span>
            <span class="text-[13px] text-muted">{{ k.label }}</span>
          </span>
        </a>
      }
    </div>

    <div class="grid gap-5 xl:grid-cols-[1.35fr_1fr] xl:gap-6">
      <!-- Status donut -->
      <section class="card flex flex-col gap-5 p-5 lg:p-6">
        <div class="flex items-center justify-between">
          <h2 class="text-[17px] font-bold">Employees by status</h2>
          <a routerLink="/employees" class="text-sm font-semibold">View all</a>
        </div>
        @if (summary.isLoading()) {
          <app-state kind="loading" />
        } @else if (summary.error()) {
          <app-state kind="error" text="Couldn’t load the status summary." />
        } @else {
          <div class="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
            <app-donut [segments]="statusSegments()" [center]="'' + (summary.value()?.employees ?? 0)" caption="employees" />
            <ul class="grid w-full flex-1 grid-cols-1 gap-2 min-[420px]:grid-cols-2">
              @for (s of statusSegments(); track s.label) {
                <li class="flex items-center gap-2.5 rounded-xl border border-line-soft px-3 py-2.5">
                  <span class="size-2.5 shrink-0 rounded-full" [style.background]="s.color"></span>
                  <span class="flex-1 text-[13px] text-body">{{ s.label }}</span>
                  <span class="text-sm font-bold">{{ s.value | number }}</span>
                </li>
              }
            </ul>
          </div>
        }
      </section>

      <!-- Needs attention -->
      <section class="card flex flex-col overflow-hidden">
        <div class="flex items-center justify-between px-5 pt-5 pb-3 lg:px-6">
          <h2 class="flex items-center gap-2 text-[17px] font-bold"><ng-icon name="lucideTriangleAlert" size="18" class="text-[#ff991f]" />Recent activity</h2>
          <a routerLink="/verifications" class="text-sm font-semibold">All checks</a>
        </div>
        @if (recent.isLoading()) {
          <app-state kind="loading" />
        } @else if (!recent.value()?.length) {
          <app-state text="No checks have started yet." icon="lucideClock" />
        } @else {
          <ul>
            @for (r of recent.value(); track r.type + r.id) {
              <li>
                <a [routerLink]="['/employees', r.employee.id]" class="flex items-center gap-3 border-t border-line-soft px-5 py-3 text-navy hover:bg-canvas lg:px-6">
                  <app-check-tile [type]="r.type" [size]="36" />
                  <span class="flex min-w-0 flex-1 flex-col">
                    <span class="truncate text-sm font-semibold">{{ name(r.employee) }}</span>
                    <span class="truncate text-xs text-muted">{{ label(r.type) }} · {{ r.employee.lot?.name || 'No lot' }} · {{ date(r.initiated_at) }}</span>
                  </span>
                  <app-chip [label]="r.verification_status.name" />
                </a>
              </li>
            }
          </ul>
        }
      </section>
    </div>

    <div class="grid gap-5 xl:grid-cols-[1.35fr_1fr] xl:gap-6">
      <!-- Lots -->
      <section class="card overflow-hidden">
        <div class="flex items-center justify-between px-5 pt-5 pb-3 lg:px-6">
          <h2 class="text-[17px] font-bold">Active lots</h2>
          <a routerLink="/lots" class="text-sm font-semibold">All lots</a>
        </div>
        @if (lots.isLoading()) {
          <app-state kind="loading" />
        } @else if (!lots.value()?.items?.length) {
          <app-state text="You have no active lots yet." icon="lucidePackage" />
        } @else {
          @for (l of lots.value()!.items; track l.id) {
            @let g = groups(l.overall);
            <a [routerLink]="['/lots', l.id]" class="flex flex-col gap-2.5 border-t border-line-soft px-5 py-4 text-navy hover:bg-canvas lg:px-6">
              <span class="flex items-center gap-3">
                <span class="tile size-9 bg-primary-soft"><ng-icon name="lucidePackage" size="17" class="text-primary" /></span>
                <span class="flex min-w-0 flex-1 flex-col">
                  <span class="truncate text-sm font-semibold">{{ l.name }}</span>
                  <span class="text-xs text-muted">{{ l.employees }} employees · started {{ date(l.created_at) }}</span>
                </span>
                <span class="text-sm font-bold">{{ pct(g.cleared, l.employees) }}%<span class="font-normal text-muted"> cleared</span></span>
              </span>
              <app-seg-bar [total]="l.employees" [segments]="seg(g)" />
            </a>
          }
        }
      </section>

      <!-- By check type -->
      <section class="card flex flex-col gap-4 p-5 lg:p-6">
        <h2 class="text-[17px] font-bold">Checks by type</h2>
        <div class="grid grid-cols-2 gap-3">
          @for (t of byType(); track t.key) {
            <a routerLink="/verifications" [queryParams]="{ type: t.key }" class="flex flex-col gap-2 rounded-xl border border-line-soft p-3 text-navy hover:border-field">
              <span class="flex items-center gap-2"><app-check-tile [type]="t.key" [size]="28" /><span class="text-[13px] font-semibold">{{ t.label }}</span></span>
              <span class="h-1.5 rounded-full bg-line-soft"><span class="block h-1.5 rounded-full" [style.width.%]="t.pct" [style.background]="t.bar"></span></span>
              <span class="text-xs text-muted">{{ t.cleared }} / {{ t.total }} cleared</span>
            </a>
          }
        </div>
      </section>
    </div>
  `,
})
export class DashboardPage {
  private readonly data = inject(ClientDataService);
  private readonly auth = inject(AuthService);

  protected readonly greeting = greeting();
  protected readonly firstName = computed(() => this.auth.user()?.first_name ?? 'there');

  protected readonly dash = rxResource({ stream: () => this.data.dashboard() });
  protected readonly summary = rxResource({ stream: () => this.data.summary() });
  protected readonly recent = rxResource({ stream: () => this.data.recent(6) });
  protected readonly lots = rxResource({ stream: () => this.data.lotStats({ is_active: true, per_page: 5 }) });

  protected readonly kpis = computed(() => {
    const d = this.dash.value();
    const s = this.summary.value();
    const g = groupCounts(s?.overall);
    return [
      { label: 'Employees', value: s?.employees ?? d?.employees ?? 0, icon: 'lucideUsers', tile: '#e9f2ff', ink: '#0065ff', link: '/employees', query: {}, spark: '2,18 12,14 22,15 32,9 42,10 54,4' },
      { label: 'Not started', value: g.notStarted, icon: 'lucideClock', tile: '#f4f5f7', ink: '#5e6c84', link: '/employees', query: { status: 'not_started' }, spark: '2,8 12,10 22,9 32,13 42,12 54,16' },
      { label: 'In progress', value: g.progress, icon: 'lucideRefreshCw', tile: '#e6fcff', ink: '#00849a', link: '/employees', query: { status: 'in_progress' }, spark: '2,14 12,12 22,16 32,10 42,11 54,7' },
      { label: 'Needs attention', value: g.attention, icon: 'lucideTriangleAlert', tile: '#fff4e0', ink: '#b76e00', link: '/employees', query: { status: 'insufficient' }, spark: '2,12 12,9 22,13 32,11 42,15 54,12' },
      { label: 'Cleared', value: g.cleared, icon: 'lucideCircleCheck', tile: '#e3fcef', ink: '#00875a', link: '/employees', query: { status: 'cleared' }, spark: '2,19 12,16 22,14 32,10 42,7 54,3' },
    ];
  });

  protected readonly statusSegments = computed<Segment[]>(() => {
    const o = this.summary.value()?.overall;
    const n = (k: string) => (o as Record<string, number> | undefined)?.[k] ?? 0;
    return [
      { label: 'Cleared', value: n('cleared') + n('closed'), color: '#36b37e' },
      { label: 'In progress', value: n('in_progress') + n('on_hold'), color: '#0065ff' },
      { label: 'Initiated', value: n('initiated'), color: '#97a0af' },
      { label: 'Insufficient', value: n('insufficient'), color: '#ff991f' },
      { label: 'Discrepancy', value: n('discrepancy'), color: '#de350b' },
      { label: 'Not started', value: n('not_started'), color: '#dfe1e6' },
    ];
  });

  protected readonly byType = computed(() => {
    const rows = this.dash.value()?.by_type ?? [];
    return CHECK_TYPES.map(t => {
      const r = rows.find(x => x.type === t.key);
      const total = r?.total ?? 0;
      const cleared = r?.cleared ?? 0;
      return { ...t, total, cleared, pct: total ? Math.round((cleared / total) * 100) : 0 };
    });
  });

  protected groups = groupCounts;
  protected seg(g: ReturnType<typeof groupCounts>): Segment[] {
    return [
      { label: 'Cleared', value: g.cleared, color: '#36b37e' },
      { label: 'In progress', value: g.progress, color: '#0065ff' },
      { label: 'Needs attention', value: g.attention, color: '#ff991f' },
    ];
  }
  protected pct(n: number, total: number): number {
    return total ? Math.round((n / total) * 100) : 0;
  }
  protected name = fullName;
  protected date = fmtDate;
  protected label(t: Parameters<typeof checkType>[0]): string {
    return checkType(t)?.label ?? t;
  }
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}
