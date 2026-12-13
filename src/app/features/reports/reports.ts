import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { concatMap, from, map, type Observable, of, switchMap, toArray } from 'rxjs';

import { bucket, CHECK_STATUS_LABELS, type CheckStatus } from '@/core/constants/check-status';
import { CHECK_TYPES } from '@/core/constants/check-types';
import { type Employee, fullName, type VerificationSummary } from '@/core/models';
import { ClientDataService } from '@/core/services/client-data.service';
import { type Cell, downloadCsv, downloadExcel, fmtDate, fmtDateTime, htmlTable, printHtml, type Sheet, xml } from '@/core/services/export';
import { ToastService } from '@/shared/toast';
import { employeeReportHtml } from './report-html';

type Kind = 'lot' | 'employee' | 'status';
type Format = 'Excel' | 'CSV' | 'PDF';
type Item = VerificationSummary['items'][number];

interface Recent {
  name: string;
  meta: string;
  icon: string;
  tile: string;
  ink: string;
}

const RECENT_KEY = 'bgv.client.recent-reports';
/** Employee reports fetch every check of every employee; keep a batch reasonable. */
const MAX_EMPLOYEE_REPORTS = 50;

@Component({
  selector: 'app-reports',
  imports: [NgIcon],
  template: `
    <div class="flex items-center gap-3.5">
      <span class="tile hidden size-[52px] rounded-[14px] bg-[#e6fcff] sm:flex"><ng-icon name="lucideFileText" size="25" class="text-[#00849a]" /></span>
      <div class="flex flex-col gap-1">
        <h1 class="page-title">Reports</h1>
        <p class="text-sm text-muted">Download a lot summary, employee reports, or a sheet of what needs follow-up.</p>
      </div>
    </div>

    <div class="grid gap-3.5 md:grid-cols-3" role="radiogroup" aria-label="Report type">
      @for (k of kinds; track k.key) {
        <button type="button" role="radio" [attr.aria-checked]="kind() === k.key" (click)="setKind(k.key)"
          class="flex flex-col items-start gap-2.5 rounded-2xl bg-white p-4 text-left transition-shadow"
          [class]="kind() === k.key ? 'border-2 border-primary shadow-[0_6px_18px_rgba(0,101,255,0.15)]' : 'm-px border border-line hover:shadow-sm'">
          <span class="flex w-full items-center justify-between">
            <span class="tile size-[46px] rounded-[14px]" [style.background]="k.tile"><ng-icon [name]="k.icon" size="22" [style.color]="k.ink" /></span>
            <span class="size-5 rounded-full" [class]="kind() === k.key ? 'border-[6px] border-primary' : 'border-2 border-[#c1c7d0]'"></span>
          </span>
          <span class="text-base font-bold">{{ k.label }}</span>
          <span class="text-[13px] leading-5 text-muted">{{ k.hint }}</span>
        </button>
      }
    </div>

    <div class="grid items-start gap-5 lg:grid-cols-2">
      <section class="card flex flex-col gap-5 p-5">
        <h2 class="text-[17px] font-bold">Options</h2>
        <div class="grid gap-4 sm:grid-cols-2">
          <label class="label">Lot
            <span class="flex h-[42px] items-center gap-1.5 rounded-[10px] border border-field px-2.5">
              <ng-icon name="lucidePackage" size="15" class="text-muted" />
              <select class="h-full min-w-0 flex-1 bg-transparent text-sm font-normal outline-none" [value]="lotId() ?? ''" (change)="lotId.set(+$any($event.target).value || null)">
                <option value="">All lots</option>
                @for (l of lots.value() ?? []; track l.id) { <option [value]="l.id">{{ l.name }}</option> }
              </select>
            </span>
          </label>
          @if (kind() !== 'status') {
            <label class="label">Employees
              <span class="flex h-[42px] items-center gap-1.5 rounded-[10px] border border-field px-2.5">
                <ng-icon name="lucideFunnel" size="15" class="text-muted" />
                <select class="h-full min-w-0 flex-1 bg-transparent text-sm font-normal outline-none" [value]="only()" (change)="only.set($any($event.target).value)">
                  <option value="">Everyone</option>
                  <option value="cleared">Cleared only</option>
                  <option value="in_progress">In progress</option>
                  <option value="not_started">Not started</option>
                </select>
              </span>
            </label>
          }
        </div>
        <div class="flex flex-col gap-2">
          <span class="text-[13px] font-semibold">Format</span>
          <div class="flex flex-wrap gap-2">
            @for (f of formats(); track f.key) {
              <button type="button" [attr.aria-pressed]="format() === f.key" (click)="format.set(f.key)"
                class="inline-flex h-[38px] items-center gap-2 rounded-[10px] border px-3.5 text-sm font-semibold"
                [class]="format() === f.key ? 'border-primary bg-primary-soft text-primary-hover' : 'border-field bg-white text-body'">
                <ng-icon [name]="f.icon" size="16" />{{ f.key }}
              </button>
            }
          </div>
        </div>
        @if (kind() === 'employee') {
          <p class="text-xs text-muted">Opens one printable page per employee (up to {{ max }}). Choose “Save as PDF” in the print dialog.</p>
        } @else if (format() === 'PDF') {
          <p class="text-xs text-muted">Opens a printable page. Choose “Save as PDF” in the print dialog.</p>
        }
        <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#cce0ff] bg-[#f5f9ff] p-3.5">
          <span class="inline-flex items-center gap-2 text-[13px] text-body"><ng-icon name="lucideSparkles" size="16" class="text-primary" />{{ summary() }}</span>
          <button type="button" class="btn btn-primary w-full sm:w-auto" [disabled]="busy()" (click)="download()">
            <ng-icon [name]="busy() ? 'lucideLoaderCircle' : 'lucideDownload'" size="17" [class.animate-spin]="busy()" />{{ busy() ? progress() || 'Preparing…' : 'Download' }}
          </button>
        </div>
      </section>

      <section class="card overflow-hidden">
        <div class="px-5 pt-5 pb-3"><h2 class="text-[17px] font-bold">Recent downloads</h2><p class="mt-0.5 text-[13px] text-muted">Reports you made from this browser.</p></div>
        @for (r of recent(); track $index) {
          <div class="flex items-center gap-3 border-t border-line-soft px-5 py-3">
            <span class="tile size-10" [style.background]="r.tile"><ng-icon [name]="r.icon" size="19" [style.color]="r.ink" /></span>
            <span class="flex min-w-0 flex-1 flex-col"><span class="truncate text-sm font-semibold">{{ r.name }}</span><span class="text-xs text-muted">{{ r.meta }}</span></span>
          </div>
        } @empty {
          <div class="flex flex-col items-center gap-2 border-t border-line-soft px-5 py-10 text-center">
            <span class="tile size-12 rounded-xl bg-canvas"><ng-icon name="lucideFileText" size="22" class="text-subtle" /></span>
            <span class="text-sm text-muted">Nothing downloaded yet.</span>
          </div>
        }
      </section>
    </div>
  `,
})
export class ReportsPage {
  private readonly data = inject(ClientDataService);
  private readonly toast = inject(ToastService);

  protected readonly max = MAX_EMPLOYEE_REPORTS;
  protected readonly kinds = [
    { key: 'lot' as Kind, label: 'Lot summary', hint: 'One row per employee with every check’s status. Good for HR records.', icon: 'lucideFileSpreadsheet', tile: '#e3fcef', ink: '#00875a' },
    { key: 'employee' as Kind, label: 'Employee reports', hint: 'A full verification report per employee, ready to save as PDF.', icon: 'lucideUsers', tile: '#e9f2ff', ink: '#0065ff' },
    { key: 'status' as Kind, label: 'Status sheet', hint: 'Only employees with an insufficiency or discrepancy, to follow up on.', icon: 'lucideTriangleAlert', tile: '#fff4e0', ink: '#b76e00' },
  ];

  protected readonly kind = signal<Kind>('lot');
  protected readonly format = signal<Format>('Excel');
  protected readonly lotId = signal<number | null>(Number(inject(ActivatedRoute).snapshot.queryParamMap.get('lot')) || null);
  protected readonly only = signal<'' | CheckStatus>('');
  protected readonly busy = signal(false);
  protected readonly progress = signal('');
  protected readonly recent = signal<Recent[]>(readRecent());

  protected readonly lots = rxResource({ stream: () => this.data.lotOptions() });
  private readonly counts = rxResource({ params: () => this.lotId(), stream: ({ params }) => this.data.summary({ lot_id: params ?? undefined }) });

  protected readonly formats = computed(() =>
    this.kind() === 'employee'
      ? [{ key: 'PDF' as Format, icon: 'lucidePrinter' }]
      : [
          { key: 'Excel' as Format, icon: 'lucideFileSpreadsheet' },
          { key: 'CSV' as Format, icon: 'lucideFileText' },
          { key: 'PDF' as Format, icon: 'lucidePrinter' },
        ],
  );

  private readonly lotName = computed(() => this.lots.value()?.find(l => l.id === this.lotId())?.name ?? 'All lots');

  protected readonly summary = computed(() => {
    const o = this.counts.value()?.overall;
    const total = this.counts.value()?.employees ?? 0;
    const k = this.kinds.find(x => x.key === this.kind())!;
    const n = this.kind() === 'status' ? (o?.insufficient ?? 0) + (o?.discrepancy ?? 0) : total;
    const who = this.kind() === 'status' ? 'open items' : 'employees';
    return `${k.label} · ${this.lotName()} · ${this.counts.isLoading() ? '…' : n} ${who} · ${this.format()}`;
  });

  protected setKind(k: Kind): void {
    this.kind.set(k);
    if (!this.formats().some(f => f.key === this.format())) this.format.set(this.formats()[0].key);
  }

  protected download(): void {
    this.busy.set(true);
    this.progress.set('Fetching employees…');
    const kind = this.kind();
    const query = {
      lot_id: this.lotId() ?? undefined,
      check_status: kind === 'status' ? undefined : this.only() || undefined,
    };
    const load$: Observable<{ people: Employee[]; items: Item[] }> = this.data.allEmployees(query).pipe(
      switchMap(people => {
        const list = kind === 'employee' ? people.slice(0, MAX_EMPLOYEE_REPORTS) : people;
        this.progress.set('Reading checks…');
        return this.data.summaryFor(list.map(e => e.id)).pipe(map(items => ({ people: list, items })));
      }),
    );

    load$
      .pipe(
        switchMap(({ people, items }) => {
          if (kind !== 'employee') return of({ people, items, html: '' });
          let done = 0;
          return from(people).pipe(
            concatMap(e =>
              this.data.employeeChecks(e.id).pipe(
                map(groups => {
                  this.progress.set(`Building ${++done} of ${people.length}…`);
                  const overall = items.find(i => i.employee_id === e.id)?.overall ?? null;
                  return employeeReportHtml(e, groups.flatMap(g => g.records.map(record => ({ type: g.type, record }))), overall);
                }),
              ),
            ),
            toArray(),
            map(pages => ({ people, items, html: pages.join('') })),
          );
        }),
      )
      .subscribe({
        next: ({ people, items, html }) => {
          this.busy.set(false);
          this.progress.set('');
          if (!people.length) {
            this.toast.info('No employees match these options.');
            return;
          }
          if (kind === 'employee') return this.finishPrint(`Employee reports · ${this.lotName()}`, html, people.length);
          const sheet = kind === 'lot' ? this.lotSheet(people, items) : this.statusSheet(people, items);
          if (!sheet.rows.length) {
            this.toast.info('Nothing needs follow-up here.');
            return;
          }
          if (this.format() === 'CSV') downloadCsv(sheet);
          else if (this.format() === 'Excel') downloadExcel(sheet);
          else return this.finishPrint(sheet.title, `<section class="page"><div class="head"><div><h1>${xml(sheet.title)}</h1><div class="muted">${xml(this.lotName())}</div></div><div class="muted">Generated ${xml(fmtDate(new Date().toISOString()))}</div></div>${htmlTable(sheet.header, sheet.rows)}</section>`, sheet.rows.length);
          this.remember(sheet.title, sheet.rows.length);
          this.toast.success(`Downloaded ${sheet.title}.`);
        },
        error: () => {
          this.busy.set(false);
          this.progress.set('');
          this.toast.error('Couldn’t build the report. Try again.');
        },
      });
  }

  private finishPrint(title: string, html: string, n: number): void {
    if (!printHtml(title, html)) {
      this.toast.error('Your browser blocked the report window. Allow pop-ups for this site and try again.');
      return;
    }
    this.remember(title, n);
  }

  private lotSheet(people: Employee[], items: Item[]): Sheet {
    const by = new Map(items.map(i => [i.employee_id, i]));
    const label = (s: CheckStatus | undefined) => (s ? CHECK_STATUS_LABELS[s] : '');
    return {
      name: `lot-summary-${this.lotName()}`,
      title: `Lot summary · ${this.lotName()}`,
      header: ['Employee', 'Email', 'Mobile', 'Lot', 'Overall', ...CHECK_TYPES.map(t => t.label)],
      rows: people.map(e => {
        const i = by.get(e.id);
        return [fullName(e), e.email, e.mobile, e.lot?.name, label(i?.overall), ...CHECK_TYPES.map(t => label(i?.checks[t.key]))] as Cell[];
      }),
    };
  }

  private statusSheet(people: Employee[], items: Item[]): Sheet {
    const by = new Map(people.map(e => [e.id, e]));
    const rows: Cell[][] = [];
    for (const i of items) {
      const e = by.get(i.employee_id);
      if (!e) continue;
      for (const t of CHECK_TYPES) {
        const s = i.checks[t.key];
        if (s && bucket(s) === 'attention') rows.push([fullName(e), e.email, e.lot?.name, t.label, CHECK_STATUS_LABELS[s]]);
      }
    }
    return { name: `status-sheet-${this.lotName()}`, title: `Status sheet · ${this.lotName()}`, header: ['Employee', 'Email', 'Lot', 'Check', 'Status'], rows };
  }

  private remember(title: string, n: number): void {
    const k = this.kinds.find(x => x.key === this.kind())!;
    const entry: Recent = { name: title, meta: `${this.kind() === 'employee' ? 'PDF' : this.format()} · ${n} rows · ${fmtDateTime(new Date().toISOString())}`, icon: k.icon, tile: k.tile, ink: k.ink };
    this.recent.update(r => {
      const next = [entry, ...r].slice(0, 8);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      return next;
    });
  }
}

function readRecent(): Recent[] {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
  } catch {
    return [];
  }
}

