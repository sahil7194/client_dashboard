import { Component, computed, inject, input } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';

import { bucket, type CheckStatus } from '@/core/constants/check-status';
import { checkType, type CheckType } from '@/core/constants/check-types';
import { type CheckRecord, fullName } from '@/core/models';
import { ClientDataService } from '@/core/services/client-data.service';
import { fmtDate, fmtDateTime, printHtml } from '@/core/services/export';
import { INVITE_LABELS, InviteService } from '@/core/services/invite.service';
import { ToastService } from '@/shared/toast';
import { Avatar, CheckTile, Chip, StateBlock } from '@/shared/ui';
import { employeeReportHtml, type ReportCheck, visibleFields } from '../reports/report-html';

@Component({
  selector: 'app-employee',
  imports: [RouterLink, NgIcon, Avatar, Chip, CheckTile, StateBlock],
  template: `
    <nav aria-label="Breadcrumb" class="flex items-center gap-1.5 text-[13px] text-muted">
      <a routerLink="/employees" class="inline-flex items-center gap-1 text-muted hover:text-navy"><ng-icon name="lucideChevronLeft" size="15" />Employees</a>
      <span aria-hidden="true">/</span><span class="truncate font-semibold text-navy">{{ emp.value() ? name(emp.value()!) : '…' }}</span>
    </nav>

    @if (emp.error()) {
      <div class="card"><app-state kind="error" text="Couldn’t load this employee." /></div>
    } @else if (emp.value(); as e) {
      @let inv = invites.stateOf(e.id);
      <section class="card overflow-hidden">
        <div class="relative h-[72px] overflow-hidden bg-ink" aria-hidden="true">
          <svg width="100%" height="72" preserveAspectRatio="none" viewBox="0 0 800 72"><circle cx="720" cy="10" r="70" fill="#12274a" /><circle cx="640" cy="80" r="46" fill="#0065ff" fill-opacity=".25" /><circle cx="90" cy="-20" r="60" fill="#12274a" /></svg>
        </div>
        <div class="relative flex flex-wrap items-end justify-between gap-4 px-5 pb-5 lg:px-6">
          <div class="flex min-w-0 flex-wrap items-end gap-4">
            <span class="-mt-9 rounded-full border-4 border-white shadow-[0_4px_12px_rgba(9,30,66,0.15)]"><app-avatar [name]="name(e)" [id]="e.id" [size]="72" /></span>
            <div class="flex min-w-0 flex-col gap-1.5 pt-3 pb-1">
              <div class="flex flex-wrap items-center gap-2.5">
                <h1 class="page-title">{{ name(e) }}</h1>
                @if (overall()) { <app-chip [status]="overall()" /> }
              </div>
              <div class="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-body">
                <span class="inline-flex items-center gap-1.5"><ng-icon name="lucideMail" size="14" class="text-muted" />{{ e.email }}</span>
                @if (e.mobile) { <span class="inline-flex items-center gap-1.5"><ng-icon name="lucidePhone" size="14" class="text-muted" />{{ e.mobile }}</span> }
                @if (e.lot) { <a [routerLink]="['/lots', e.lot.id]" class="inline-flex items-center gap-1.5"><ng-icon name="lucidePackage" size="14" />{{ e.lot.name }}</a> }
              </div>
            </div>
          </div>
          <div class="flex w-full flex-wrap items-center gap-4 sm:w-auto">
            <span class="flex items-center gap-2.5">
              <svg width="48" height="48" viewBox="0 0 48 48" role="img" [attr.aria-label]="progress().done + ' of ' + progress().total + ' checks cleared'">
                <circle cx="24" cy="24" r="20" fill="none" stroke="#edf0f5" stroke-width="6" />
                @if (progress().done) { <circle cx="24" cy="24" r="20" fill="none" stroke="#36b37e" stroke-width="6" stroke-linecap="round" [attr.stroke-dasharray]="ring()" transform="rotate(-90 24 24)" /> }
              </svg>
              <span class="flex flex-col leading-tight"><strong class="text-base">{{ progress().done }} of {{ progress().total }}</strong><span class="text-xs text-muted">checks cleared</span></span>
            </span>
            <span class="flex flex-1 gap-2 sm:flex-none">
              <button type="button" class="btn flex-1 sm:flex-none" (click)="resend()"><ng-icon [name]="inv.status === 'not_sent' ? 'lucideSend' : 'lucideRefreshCw'" size="16" />{{ inv.status === 'not_sent' ? 'Send invite' : 'Resend' }}</button>
              <button type="button" class="btn btn-primary flex-1 sm:flex-none" [disabled]="!checks.hasValue()" (click)="download()"><ng-icon name="lucideDownload" size="16" />{{ progress().done === progress().total && progress().total ? 'Final report' : 'Interim report' }}</button>
            </span>
          </div>
        </div>
        <ol class="grid grid-cols-2 gap-3 border-t border-line-soft px-5 py-4 md:grid-cols-4 lg:px-6">
          @for (s of steps(); track s.label) {
            <li class="flex items-center gap-2.5">
              <span class="tile size-8 rounded-full" [style.background]="s.bg"><ng-icon [name]="s.icon" size="15" [style.color]="s.ink" /></span>
              <span class="flex min-w-0 flex-col"><span class="text-[13px] font-semibold" [style.color]="s.fg">{{ s.label }}</span><span class="truncate text-xs text-muted">{{ s.sub }}</span></span>
            </li>
          }
        </ol>
      </section>

      @if (checks.isLoading()) {
        <div class="card"><app-state kind="loading" text="Loading checks…" /></div>
      } @else if (checks.error()) {
        <div class="card"><app-state kind="error" text="Couldn’t load the checks."><button class="btn" (click)="checks.reload()">Try again</button></app-state></div>
      } @else if (!cards().length) {
        <div class="card"><app-state icon="lucideClock" text="No checks have started for this employee yet. They start once the candidate fills in their details." /></div>
      } @else {
        <div class="grid items-start gap-4 lg:grid-cols-2">
          @for (c of cards(); track c.key) {
            <section class="card overflow-hidden border-t-[3px]" [style.border-top-color]="c.accent">
              <div class="flex items-center gap-3 border-b border-line-soft px-5 py-4">
                <app-check-tile [type]="c.type" [size]="40" />
                <span class="flex min-w-0 flex-1 flex-col"><h2 class="text-base font-bold">{{ c.title }}</h2><span class="text-xs text-muted">Started {{ date(c.record.initiated_at || c.record.created_at) }}</span></span>
                <app-chip [label]="c.record.verification_status?.name" />
              </div>
              <div class="flex flex-col gap-4 px-5 py-4">
                @if (c.fields.length) {
                  <dl class="grid grid-cols-1 gap-x-5 gap-y-3 min-[420px]:grid-cols-2">
                    @for (f of c.fields; track f.label) {
                      <div class="flex min-w-0 flex-col gap-0.5"><dt class="text-xs text-muted">{{ f.label }}</dt><dd class="text-sm font-medium break-words">{{ f.value }}</dd></div>
                    }
                  </dl>
                }
                <p class="flex gap-2.5 rounded-xl px-3.5 py-3 text-sm leading-6 text-body" [style.background]="c.noteBg">
                  <ng-icon [name]="c.noteIcon" size="17" class="mt-0.5 shrink-0" [style.color]="c.accent" />
                  {{ c.record.client_review || c.fallback }}
                </p>
              </div>
            </section>
          }
        </div>
      }
    } @else {
      <div class="card"><app-state kind="loading" /></div>
    }
  `,
})
export class EmployeePage {
  private readonly data = inject(ClientDataService);
  protected readonly invites = inject(InviteService);
  private readonly toast = inject(ToastService);

  readonly id = input.required<string>();
  private readonly empId = computed(() => Number(this.id()));

  protected readonly emp = rxResource({ params: () => this.empId(), stream: ({ params }) => this.data.employee(params) });
  protected readonly checks = rxResource({ params: () => this.empId(), stream: ({ params }) => this.data.employeeChecks(params) });
  protected readonly sum = rxResource({ params: () => this.empId(), stream: ({ params }) => this.data.summaryFor([params]) });

  protected readonly overall = computed(() => this.sum.value()?.[0]?.overall ?? null);

  /** One card per record, worst first. */
  protected readonly cards = computed(() =>
    (this.checks.value() ?? [])
      .flatMap(g => g.records.map((r, i) => ({ type: g.type, record: r, n: g.records.length > 1 ? i + 1 : 0 })))
      .map(({ type, record, n }) => {
        const meta = checkType(type);
        const st = this.statusKey(record);
        const tone = TONES[bucket(st)];
        return {
          key: `${type}-${record.id}`,
          type,
          record,
          title: meta.label + (n ? ` #${n}` : ''),
          fields: visibleFields(record),
          rank: ORDER[bucket(st)],
          fallback: FALLBACK[bucket(st)],
          ...tone,
        };
      })
      .sort((a, b) => a.rank - b.rank),
  );

  protected readonly progress = computed(() => {
    const items = this.sum.value()?.[0]?.checks ?? {};
    const all = Object.values(items) as CheckStatus[];
    return { total: all.length, done: all.filter(s => bucket(s) === 'cleared').length };
  });

  protected readonly ring = computed(() => {
    const C = 2 * Math.PI * 20;
    const p = this.progress();
    const len = p.total ? (p.done / p.total) * C : 0;
    return `${len} ${C}`;
  });

  protected readonly steps = computed(() => {
    const e = this.emp.value();
    const inv = e ? this.invites.stateOf(e.id) : null;
    const p = this.progress();
    const started = (this.checks.value() ?? []).length > 0;
    const done = { bg: '#e3fcef', ink: '#00875a', fg: '#172b4d' };
    const now = { bg: '#e9f2ff', ink: '#0065ff', fg: '#0052cc' };
    const todo = { bg: '#f4f6fb', ink: '#97a0af', fg: '#5e6c84' };
    const invited = inv && inv.status !== 'not_sent';
    const complete = p.total > 0 && p.done === p.total;
    return [
      { label: 'Invite', sub: inv ? (inv.last_sent_at ? `${INVITE_LABELS[inv.status]} · ${fmtDateTime(inv.last_sent_at)}` : 'Not sent') : '', icon: 'lucideMail', ...(invited ? done : now) },
      { label: 'Details submitted', sub: started ? 'Received' : 'Waiting for candidate', icon: 'lucideUser', ...(started ? done : invited ? now : todo) },
      { label: 'Checks', sub: p.total ? `${p.done} of ${p.total} cleared` : 'Not started', icon: 'lucideClock', ...(complete ? done : started ? now : todo) },
      { label: 'Final report', sub: complete ? 'Ready to download' : 'Not ready yet', icon: 'lucideFileText', ...(complete ? done : todo) },
    ];
  });

  private statusKey(r: CheckRecord): CheckStatus {
    const n = (r.verification_status?.name ?? '').toLowerCase().replace(/\s+/g, '_');
    return (['cleared', 'closed', 'initiated', 'in_progress', 'on_hold', 'insufficient', 'discrepancy'].includes(n) ? n : 'in_progress') as CheckStatus;
  }

  protected resend(): void {
    const e = this.emp.value();
    if (!e) return;
    this.invites.send([e]).subscribe(([s]) =>
      s.status === 'sent' ? this.toast.success(`Invite sent to ${e.email}.`) : this.toast.error(`Couldn’t send: ${s.error}`),
    );
  }

  protected download(): void {
    const e = this.emp.value();
    if (!e) return;
    const checks: ReportCheck[] = (this.checks.value() ?? []).flatMap(g => g.records.map(record => ({ type: g.type as CheckType, record })));
    const ok = printHtml(`Verification report · ${fullName(e)}`, employeeReportHtml(e, checks, this.overall()));
    if (!ok) this.toast.error('Your browser blocked the report window. Allow pop-ups for this site and try again.');
  }

  protected name = fullName;
  protected date = fmtDate;
}

const ORDER = { attention: 0, progress: 1, not_started: 2, cleared: 3 };
const TONES = {
  attention: { accent: '#ff991f', noteBg: '#fff7e6', noteIcon: 'lucideTriangleAlert' },
  progress: { accent: '#0065ff', noteBg: '#f5f9ff', noteIcon: 'lucideClock' },
  not_started: { accent: '#c1c7d0', noteBg: '#f4f6fb', noteIcon: 'lucideClock' },
  cleared: { accent: '#36b37e', noteBg: '#f0faf5', noteIcon: 'lucideCircleCheck' },
};
const FALLBACK = {
  attention: 'This check needs something from the candidate or your team. Your account manager will be in touch.',
  progress: 'Our team is working on this check.',
  not_started: 'This check hasn’t started yet.',
  cleared: 'This check is complete.',
};
