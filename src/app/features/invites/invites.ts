import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';

import { lotCheckTypes } from '@/core/constants/check-types';
import { type Employee, fullName } from '@/core/models';
import { ClientDataService } from '@/core/services/client-data.service';
import { fmtDateTime } from '@/core/services/export';
import { INVITE_LABELS, type InviteStatus, InviteService } from '@/core/services/invite.service';
import { ToastService } from '@/shared/toast';
import { Avatar, CheckTile, Chip, StateBlock } from '@/shared/ui';

import { environment } from '../../../environments/environment';

/**
 * Invites for one lot. The API has no invite endpoints yet, so invite state is kept in
 * this browser (see InviteService); the employee list itself is live.
 */
@Component({
  selector: 'app-invites',
  imports: [RouterLink, NgIcon, Avatar, Chip, CheckTile, StateBlock],
  template: `
    <div class="flex flex-wrap items-end justify-between gap-4">
      <div class="flex items-center gap-3.5">
        <span class="tile hidden size-[52px] rounded-[14px] bg-primary-soft sm:flex"><ng-icon name="lucideSend" size="24" class="text-primary" /></span>
        <div class="flex flex-col gap-1">
          <h1 class="page-title">Send invites</h1>
          <p class="text-sm text-muted">Candidates get an email with a link to fill in their details for verification.</p>
        </div>
      </div>
      <label class="flex h-10 w-full items-center gap-1.5 rounded-[10px] border border-field bg-white px-2.5 sm:w-72">
        <ng-icon name="lucidePackage" size="16" class="text-muted" /><span class="sr-only">Lot</span>
        <select class="h-full min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none" [value]="lotId() ?? ''" (change)="setLot(+$any($event.target).value || null)">
          @if (!lotId()) { <option value="">Choose a lot</option> }
          @for (l of lots.value() ?? []; track l.id) { <option [value]="l.id">{{ l.name }}</option> }
        </select>
      </label>
    </div>

    <p class="flex items-start gap-2.5 rounded-xl border border-[#ffe2b3] bg-[#fffaf0] px-4 py-3 text-[13px] text-[#7a4a00]">
      <ng-icon name="lucideTriangleAlert" size="17" class="mt-px shrink-0 text-[#b76e00]" />
      @if (demo) { Demo mode: no emails are sent. Sends are recorded in this browser so you can try the flow. } @else { Invite emails are not sent yet: the server has no invite endpoint, so sends are only recorded in this browser. }
    </p>

    @if (!lotId()) {
      <div class="card"><app-state icon="lucidePackage" text="Choose a lot to see who still needs an invite." /></div>
    } @else {
      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        @for (c of counts(); track c.key) {
          <button type="button" class="card flex items-center gap-3 p-4 text-left" [class.!border-primary]="filter() === c.key" (click)="filter.set(filter() === c.key ? 'all' : c.key)">
            <span class="tile size-10" [style.background]="c.tile"><ng-icon [name]="c.icon" size="19" [style.color]="c.ink" /></span>
            <span class="flex flex-col"><span class="text-xl font-bold">{{ c.value }}</span><span class="text-xs text-muted">{{ c.label }}</span></span>
          </button>
        }
      </div>

      <div class="grid items-start gap-5 xl:grid-cols-[1fr_360px]">
        <section class="card overflow-hidden">
          <div class="flex flex-wrap items-center gap-3 px-5 pt-4 pb-3">
            <h2 class="flex-1 text-[17px] font-bold">{{ filterLabel() }}</h2>
            @if (filter() !== 'all') { <button type="button" class="text-[13px] font-semibold text-primary-hover" (click)="filter.set('all')">Show everyone</button> }
          </div>

          @if (selected().length) {
            <div class="mx-3 mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-ink px-4 py-2.5 text-sm text-white">
              <span class="font-semibold">{{ selected().length }} selected</span>
              <button type="button" class="text-[13px] text-subtle hover:text-white" (click)="selected.set([])">Clear</button>
            </div>
          }

          @if (people.isLoading()) {
            <app-state kind="loading" text="Loading employees…" />
          } @else if (people.error()) {
            <app-state kind="error" text="Couldn’t load this lot’s employees."><button class="btn" (click)="people.reload()">Try again</button></app-state>
          } @else if (!shown().length) {
            <app-state icon="lucideMail" [text]="filter() === 'not_sent' ? 'Everyone in this lot has an invite.' : 'Nobody here.'" />
          } @else {
            <ul>
              <li class="flex items-center gap-3 border-b border-line-soft bg-[#f8fafd] px-5 py-2 text-[11px] font-bold tracking-[0.06em] text-muted uppercase">
                <input type="checkbox" class="size-4 accent-primary" [checked]="allOn()" (change)="toggleAll()" aria-label="Select everyone shown" />Employee
              </li>
              @for (e of shown(); track e.id) {
                @let s = invites.stateOf(e.id);
                <li class="flex items-center gap-3 border-t border-line-soft px-5 py-3 first:border-t-0" [class.bg-primary-soft]="isOn(e.id)">
                  <input type="checkbox" class="size-4 shrink-0 accent-primary" [checked]="isOn(e.id)" (change)="toggle(e.id)" [attr.aria-label]="'Select ' + name(e)" />
                  <app-avatar [name]="name(e)" [id]="e.id" />
                  <a [routerLink]="['/employees', e.id]" class="flex min-w-0 flex-1 flex-col text-navy">
                    <span class="truncate text-sm font-semibold">{{ name(e) }}</span>
                    <span class="truncate text-[13px] text-muted">{{ e.email }}</span>
                  </a>
                  <span class="hidden flex-col items-end gap-1 sm:flex">
                    <app-chip [label]="label(s.status)" />
                    <span class="text-xs" [class]="s.error ? 'text-[#bf2600]' : 'text-muted'">{{ s.error || (s.last_sent_at ? when(s.last_sent_at) + (s.send_count > 1 ? ' · ' + s.send_count + ' sends' : '') : '') }}</span>
                  </span>
                  <span class="sm:hidden"><app-chip [label]="label(s.status)" /></span>
                </li>
              }
            </ul>
          }
        </section>

        <!-- Preview & send -->
        <aside class="card sticky top-[88px] flex flex-col gap-4 p-5">
          <div class="flex flex-col items-center gap-3 rounded-2xl bg-gradient-to-b from-primary-soft to-white px-4 pt-6 pb-4 text-center">
            <svg width="96" height="72" viewBox="0 0 96 72" fill="none" aria-hidden="true">
              <rect x="6" y="14" width="84" height="54" rx="8" fill="#fff" stroke="#0065ff" stroke-width="2" />
              <path d="m8 18 40 28 40-28" stroke="#0065ff" stroke-width="2" stroke-linejoin="round" />
              <circle cx="78" cy="14" r="11" fill="#36b37e" /><path d="m73 14 3.5 3.5L83 11" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <span class="text-sm font-bold">Complete your background verification</span>
            <span class="text-xs leading-5 text-muted">{{ lotName() }} has asked for these checks. Click the link in the email to add your details and documents.</span>
          </div>
          <div class="flex flex-wrap gap-1.5">
            @for (t of types(); track t.key) {
              <span class="inline-flex items-center gap-1.5 rounded-full border border-line py-0.5 ps-0.5 pe-2.5 text-xs font-semibold"><app-check-tile [type]="t" [size]="20" />{{ t.label }}</span>
            }
          </div>
          <button type="button" class="btn btn-primary h-11" [disabled]="sending() || !targets().length" (click)="send()">
            <ng-icon [name]="sending() ? 'lucideLoaderCircle' : 'lucideSend'" size="17" [class.animate-spin]="sending()" />
            {{ targets().length ? 'Send ' + targets().length + ' invite' + (targets().length === 1 ? '' : 's') : 'Nobody to invite' }}
          </button>
          <span class="text-center text-xs text-muted">{{ selected().length ? 'Sends to the people you selected.' : 'Sends to everyone not invited yet.' }}</span>
        </aside>
      </div>
    }
  `,
})
export class InvitesPage {
  protected readonly demo = environment.demo;
  private readonly data = inject(ClientDataService);
  protected readonly invites = inject(InviteService);
  private readonly toast = inject(ToastService);

  protected readonly lotId = signal<number | null>(Number(inject(ActivatedRoute).snapshot.queryParamMap.get('lot')) || null);
  protected readonly filter = signal<InviteStatus | 'all'>('not_sent');
  protected readonly selected = signal<number[]>([]);
  protected readonly sending = signal(false);

  protected readonly lots = rxResource({ stream: () => this.data.lotOptions() });
  protected readonly lot = rxResource({ params: () => this.lotId() ?? undefined, stream: ({ params }) => this.data.lot(params) });
  protected readonly people = rxResource({
    params: () => this.lotId() ?? undefined,
    stream: ({ params }) => this.data.allEmployees({ lot_id: params, is_active: true }),
  });

  protected readonly types = computed(() => lotCheckTypes(this.lot.value()?.settings));
  protected readonly lotName = computed(() => this.lot.value()?.company?.name ?? 'Your employer');

  constructor() {
    // Default to the first lot once the list arrives.
    effect(() => {
      const first = this.lots.value()?.[0];
      if (first && !untracked(this.lotId)) this.lotId.set(first.id);
    });
  }

  private readonly all = computed(() => this.people.value() ?? []);
  protected readonly shown = computed(() => {
    const f = this.filter();
    return f === 'all' ? this.all() : this.all().filter(e => this.invites.stateOf(e.id).status === f);
  });
  protected readonly counts = computed(() => {
    const by = (s: InviteStatus) => this.all().filter(e => this.invites.stateOf(e.id).status === s).length;
    return [
      { key: 'not_sent' as const, label: 'Not sent', value: by('not_sent'), icon: 'lucideMail', tile: '#f4f5f7', ink: '#5e6c84' },
      { key: 'sent' as const, label: 'Sent', value: by('sent'), icon: 'lucideCircleCheck', tile: '#e3fcef', ink: '#00875a' },
      { key: 'sending' as const, label: 'Sending', value: by('sending'), icon: 'lucideLoaderCircle', tile: '#fff4e0', ink: '#b76e00' },
      { key: 'failed' as const, label: 'Failed', value: by('failed'), icon: 'lucideTriangleAlert', tile: '#ffebe6', ink: '#de350b' },
    ];
  });
  protected readonly filterLabel = computed(() => (this.filter() === 'all' ? 'Everyone in this lot' : INVITE_LABELS[this.filter() as InviteStatus]));
  protected readonly targets = computed(() => {
    const ids = new Set(this.selected());
    return ids.size ? this.all().filter(e => ids.has(e.id)) : this.all().filter(e => this.invites.stateOf(e.id).status === 'not_sent');
  });

  private readonly onSet = computed(() => new Set(this.selected()));
  protected readonly allOn = computed(() => this.shown().length > 0 && this.shown().every(e => this.onSet().has(e.id)));
  protected isOn(id: number): boolean {
    return this.onSet().has(id);
  }
  protected toggle(id: number): void {
    this.selected.update(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]));
  }
  protected toggleAll(): void {
    const ids = this.shown().map(e => e.id);
    this.selected.set(this.allOn() ? [] : ids);
  }

  protected setLot(id: number | null): void {
    this.lotId.set(id);
    this.selected.set([]);
  }

  protected send(): void {
    const list: Employee[] = this.targets();
    this.sending.set(true);
    this.invites.send(list).subscribe(states => {
      this.sending.set(false);
      this.selected.set([]);
      const failed = states.filter(s => s.status === 'failed').length;
      if (failed) {
        this.toast.error(`Sent ${states.length - failed}; ${failed} failed. They’re under Failed.`);
        this.filter.set('failed');
      } else {
        this.toast.success(`Sent ${states.length} invite${states.length === 1 ? '' : 's'}.`);
      }
    });
  }

  protected name = fullName;
  protected when = fmtDateTime;
  protected label(s: InviteStatus): string {
    return INVITE_LABELS[s];
  }
}
