import { Component, inject, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { debounceTime } from 'rxjs';

import { groupCounts } from '@/core/constants/check-status';
import type { LotStats } from '@/core/models';
import { ClientDataService } from '@/core/services/client-data.service';
import { fmtDate } from '@/core/services/export';
import { Pager, type Segment, SegBar, StateBlock } from '@/shared/ui';

type Filter = 'active' | 'closed' | 'all';

@Component({
  selector: 'app-lots',
  imports: [RouterLink, NgIcon, SegBar, StateBlock, Pager],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="flex items-center gap-3.5">
        <span class="tile hidden size-[52px] rounded-[14px] bg-primary-soft sm:flex"><ng-icon name="lucidePackage" size="25" class="text-primary" /></span>
        <div class="flex flex-col gap-1">
          <h1 class="page-title">Lots</h1>
          <p class="text-sm text-muted">Each lot is a batch of hires sharing the same checks. Open one to add employees and send invites.</p>
        </div>
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-3">
      <label class="flex h-10 min-w-0 flex-1 basis-60 items-center gap-2 rounded-[10px] border border-field bg-white px-3 sm:max-w-sm">
        <ng-icon name="lucideSearch" size="17" class="text-muted" />
        <input class="h-full min-w-0 flex-1 bg-transparent text-sm outline-none" placeholder="Search lots" aria-label="Search lots" [value]="search()" (input)="search.set($any($event.target).value)" />
      </label>
      <div class="flex rounded-[10px] border border-field bg-white p-1" role="group" aria-label="Lot status">
        @for (f of filters; track f.key) {
          <button type="button" class="h-8 rounded-lg px-3 text-[13px] font-semibold" [attr.aria-pressed]="filter() === f.key"
            [class]="filter() === f.key ? 'bg-navy text-white' : 'text-muted hover:text-navy'" (click)="filter.set(f.key); page.set(1)">{{ f.label }}</button>
        }
      </div>
    </div>

    @if (lots.isLoading() && !lots.hasValue()) {
      <div class="card"><app-state kind="loading" text="Loading lots…" /></div>
    } @else if (lots.error()) {
      <div class="card"><app-state kind="error" text="Couldn’t load your lots."><button class="btn" (click)="lots.reload()">Try again</button></app-state></div>
    } @else if (!lots.value()?.items?.length) {
      <div class="card"><app-state icon="lucidePackage" [text]="search() ? 'No lots match “' + search() + '”.' : 'No lots here yet. Your account manager creates lots for you.'" /></div>
    } @else {
      <div class="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        @for (l of lots.value()!.items; track l.id) {
          @let g = groups(l.overall);
          <article class="card flex flex-col overflow-hidden transition-shadow hover:shadow-[0_10px_28px_rgba(9,30,66,0.1)]">
            <a [routerLink]="['/lots', l.id]" class="flex flex-col gap-4 p-5 text-navy">
              <span class="flex items-start gap-3">
                <span class="tile size-11 rounded-xl" [class]="l.is_active ? 'bg-primary-soft text-primary' : 'bg-[#f4f5f7] text-muted'"><ng-icon [name]="l.is_active ? 'lucidePackage' : 'lucideArchive'" size="21" /></span>
                <span class="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span class="truncate text-base font-bold">{{ l.name }}</span>
                  <span class="flex items-center gap-1.5 text-xs text-muted"><ng-icon name="lucideCalendar" size="13" />Started {{ date(l.created_at) }}</span>
                </span>
                <span class="chip" [class]="l.is_active ? 'bg-[#e3fcef] text-[#006644]' : 'bg-[#f4f5f7] text-[#42526e]'">{{ l.is_active ? 'Active' : 'Closed' }}</span>
              </span>

              <span class="flex items-end justify-between">
                <span class="flex flex-col"><span class="text-[28px] leading-none font-bold tracking-tight">{{ l.employees }}</span><span class="mt-1 text-xs text-muted">employees</span></span>
                <span class="text-end"><span class="text-lg font-bold text-[#00875a]">{{ pct(g.cleared, l.employees) }}%</span><span class="block text-xs text-muted">cleared</span></span>
              </span>
              <app-seg-bar [total]="l.employees" [segments]="seg(g)" />
              <span class="grid grid-cols-4 gap-2 text-center">
                @for (s of stats(g); track s.label) {
                  <span class="flex flex-col rounded-lg bg-canvas py-2"><span class="text-sm font-bold" [style.color]="s.color">{{ s.value }}</span><span class="text-[11px] text-muted">{{ s.label }}</span></span>
                }
              </span>
            </a>
            <div class="mt-auto flex border-t border-line-soft">
              <a [routerLink]="['/lots', l.id]" [queryParams]="{ add: 1 }" class="flex h-12 flex-1 items-center justify-center gap-2 text-[13px] font-semibold" [class.pointer-events-none]="!l.is_active" [class.opacity-40]="!l.is_active">
                <ng-icon name="lucideUserPlus" size="16" />Add employee
              </a>
              <a [routerLink]="['/invites']" [queryParams]="{ lot: l.id }" class="flex h-12 flex-1 items-center justify-center gap-2 border-l border-line-soft text-[13px] font-semibold">
                <ng-icon name="lucideSend" size="16" />Send invites
              </a>
            </div>
          </article>
        }
      </div>
      <div class="card overflow-hidden">
        <app-pager [page]="lots.value()!.meta.page" [perPage]="lots.value()!.meta.per_page" [total]="lots.value()!.meta.total" [lastPage]="lots.value()!.meta.last_page" (pageChange)="page.set($event)" />
      </div>
    }
  `,
})
export class LotsPage {
  private readonly data = inject(ClientDataService);

  protected readonly filters: { key: Filter; label: string }[] = [
    { key: 'active', label: 'Active' },
    { key: 'closed', label: 'Closed' },
    { key: 'all', label: 'All' },
  ];
  protected readonly filter = signal<Filter>('active');
  protected readonly search = signal('');
  protected readonly page = signal(1);
  private readonly searchQ = toSignal(toObservable(this.search).pipe(debounceTime(300)), { initialValue: '' });

  protected readonly lots = rxResource({
    params: () => ({ search: this.searchQ(), f: this.filter(), page: this.page() }),
    stream: ({ params }) =>
      this.data.lotStats({
        search: params.search,
        is_active: params.f === 'all' ? undefined : params.f === 'active',
        page: params.page,
        per_page: 12,
      }),
  });

  protected groups = (o: LotStats['overall']) => groupCounts(o);
  protected date = fmtDate;
  protected pct(n: number, t: number): number {
    return t ? Math.round((n / t) * 100) : 0;
  }
  protected seg(g: ReturnType<typeof groupCounts>): Segment[] {
    return [
      { label: 'Cleared', value: g.cleared, color: '#36b37e' },
      { label: 'In progress', value: g.progress, color: '#0065ff' },
      { label: 'Needs attention', value: g.attention, color: '#ff991f' },
    ];
  }
  protected stats(g: ReturnType<typeof groupCounts>) {
    return [
      { label: 'Not started', value: g.notStarted, color: '#5e6c84' },
      { label: 'In progress', value: g.progress, color: '#0052cc' },
      { label: 'Attention', value: g.attention, color: '#b76e00' },
      { label: 'Cleared', value: g.cleared, color: '#00875a' },
    ];
  }
}
