import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgIcon } from '@ng-icons/core';
import { catchError, concatMap, from, map, of, toArray } from 'rxjs';

import { applyServerErrors } from '@/core/api/api-error';
import type { ApiError } from '@/core/api/api.types';
import type { Employee, EmployeeBody, Lot } from '@/core/models';
import { ClientDataService } from '@/core/services/client-data.service';
import { InviteService } from '@/core/services/invite.service';
import { ToastService } from '@/shared/toast';

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const MOBILE = /^\d{10,15}$/;
const DOB = /^\d{2}-\d{2}-\d{4}$/;

interface CsvRow {
  line: number;
  body: EmployeeBody;
  problems: string[];
}

/**
 * Adds employees to a lot: one through a form, or many from a CSV. Each row becomes a
 * `POST /api/employees` with the lot's company. Optionally sends their invites after.
 */
@Component({
  selector: 'app-add-employee',
  imports: [ReactiveFormsModule, NgIcon],
  template: `
    <div class="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-labelledby="add-title">
      <button type="button" class="absolute inset-0 bg-ink/55 backdrop-blur-[2px]" (click)="closed.emit(false)" aria-label="Close"></button>
      <div class="relative flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div class="flex items-start gap-3 border-b border-line-soft px-5 pt-5 pb-4 sm:px-6">
          <span class="tile size-11 rounded-xl bg-primary-soft"><ng-icon name="lucideUserPlus" size="21" class="text-primary" /></span>
          <span class="flex min-w-0 flex-1 flex-col">
            <h2 id="add-title" class="text-lg font-bold">Add employees</h2>
            <span class="truncate text-[13px] text-muted">To {{ lot().name }}</span>
          </span>
          <button type="button" class="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-canvas" (click)="closed.emit(false)" aria-label="Close"><ng-icon name="lucideX" size="19" /></button>
        </div>

        <div class="flex gap-1 px-5 pt-4 sm:px-6" role="tablist">
          @for (t of tabs; track t.key) {
            <button type="button" role="tab" [attr.aria-selected]="tab() === t.key" class="flex h-9 items-center gap-2 rounded-lg px-3 text-[13px] font-semibold"
              [class]="tab() === t.key ? 'bg-primary-soft text-primary-hover' : 'text-muted hover:text-navy'" (click)="tab.set(t.key)">
              <ng-icon [name]="t.icon" size="16" />{{ t.label }}
            </button>
          }
        </div>

        <div class="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          @if (tab() === 'one') {
            <form id="one-form" class="grid gap-4 sm:grid-cols-2" [formGroup]="form" (ngSubmit)="saveOne()" novalidate>
              <label class="label">First name *
                <input class="field" formControlName="first_name" autocomplete="off" />
                @if (err('first_name'); as e) { <span class="text-xs font-normal text-[#bf2600]">{{ e }}</span> }
              </label>
              <label class="label">Last name
                <input class="field" formControlName="last_name" autocomplete="off" />
              </label>
              <label class="label sm:col-span-2">Email *
                <span class="relative"><ng-icon name="lucideMail" size="16" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" /><input class="field ps-9" type="email" formControlName="email" autocomplete="off" /></span>
                @if (err('email'); as e) { <span class="text-xs font-normal text-[#bf2600]">{{ e }}</span> }
              </label>
              <label class="label">Mobile
                <span class="relative"><ng-icon name="lucidePhone" size="16" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" /><input class="field ps-9" inputmode="numeric" formControlName="mobile" placeholder="10 to 15 digits" /></span>
                @if (err('mobile'); as e) { <span class="text-xs font-normal text-[#bf2600]">{{ e }}</span> }
              </label>
              <label class="label">Gender
                <select class="field" formControlName="gender"><option value="">Choose</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option></select>
              </label>
              <label class="label">Date of birth
                <input class="field" type="date" formControlName="dob" [max]="today" />
                @if (err('dob'); as e) { <span class="text-xs font-normal text-[#bf2600]">{{ e }}</span> }
              </label>
              @if (formError()) {
                <p class="rounded-lg bg-[#ffebe6] px-3 py-2 text-sm text-[#bf2600] sm:col-span-2" role="alert">{{ formError() }}</p>
              }
            </form>
          } @else {
            <div class="flex flex-col gap-4">
              <label class="flex cursor-pointer flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-field bg-canvas px-5 py-8 text-center hover:border-primary">
                <span class="tile size-12 rounded-xl bg-white shadow-sm"><ng-icon name="lucideUpload" size="22" class="text-primary" /></span>
                <span class="text-sm font-semibold">{{ fileName() || 'Choose a CSV file' }}</span>
                <span class="text-xs text-muted">Columns: first_name, last_name, email, mobile, gender, date_of_birth (DD-MM-YYYY)</span>
                <input type="file" accept=".csv,text/csv" class="sr-only" (change)="pick($event)" />
              </label>
              <button type="button" class="self-start text-[13px] font-semibold text-primary-hover" (click)="template()"><ng-icon name="lucideDownload" size="14" class="me-1 align-[-2px]" />Download a template</button>
              @if (rows().length) {
                <div class="flex flex-wrap gap-2 text-[13px]">
                  <span class="chip bg-[#e3fcef] text-[#006644]">{{ validRows().length }} ready</span>
                  @if (badRows().length) { <span class="chip bg-[#ffebe6] text-[#bf2600]">{{ badRows().length }} with problems</span> }
                </div>
                @if (badRows().length) {
                  <ul class="flex max-h-40 flex-col gap-1.5 overflow-y-auto rounded-xl border border-line-soft p-3 text-[13px]">
                    @for (r of badRows(); track r.line) {
                      <li><strong>Line {{ r.line }}:</strong> <span class="text-muted">{{ r.problems.join(', ') }}</span></li>
                    }
                  </ul>
                  <p class="text-xs text-muted">Rows with problems are skipped.</p>
                }
              }
              @if (results(); as res) {
                <p class="rounded-lg px-3 py-2 text-sm" [class]="res.failed.length ? 'bg-[#fff7e6] text-[#974f0c]' : 'bg-[#e3fcef] text-[#006644]'">
                  Added {{ res.added }}. @if (res.failed.length) { {{ res.failed.length }} failed: {{ res.failed.join('; ') }} }
                </p>
              }
            </div>
          }

          <label class="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-line-soft p-3.5">
            <input type="checkbox" class="mt-0.5 size-4 accent-primary" [checked]="sendInvite()" (change)="sendInvite.set($any($event.target).checked)" />
            <span class="flex flex-col"><span class="text-sm font-semibold">Send the verification invite now</span><span class="text-xs text-muted">They get an email with a link to fill in their details.</span></span>
          </label>
        </div>

        <div class="flex gap-2 border-t border-line-soft px-5 py-4 sm:justify-end sm:px-6">
          <button type="button" class="btn flex-1 sm:flex-none" (click)="closed.emit(false)">Cancel</button>
          @if (tab() === 'one') {
            <button type="submit" form="one-form" class="btn btn-primary flex-1 sm:flex-none" [disabled]="busy()">
              @if (busy()) { <ng-icon name="lucideLoaderCircle" size="17" class="animate-spin" /> } Add employee
            </button>
          } @else {
            <button type="button" class="btn btn-primary flex-1 sm:flex-none" [disabled]="busy() || !validRows().length" (click)="saveMany()">
              @if (busy()) { <ng-icon name="lucideLoaderCircle" size="17" class="animate-spin" /> } Add {{ validRows().length || '' }} employees
            </button>
          }
        </div>
      </div>
    </div>
  `,
})
export class AddEmployeeDialog {
  private readonly data = inject(ClientDataService);
  private readonly invites = inject(InviteService);
  private readonly toast = inject(ToastService);

  readonly lot = input.required<Lot>();
  /** True when employees were added. */
  readonly closed = output<boolean>();

  protected readonly tabs = [
    { key: 'one' as const, label: 'One employee', icon: 'lucideUser' },
    { key: 'many' as const, label: 'Upload a list', icon: 'lucideFileSpreadsheet' },
  ];
  protected readonly tab = signal<'one' | 'many'>('one');
  protected readonly busy = signal(false);
  protected readonly sendInvite = signal(true);
  protected readonly formError = signal<string | null>(null);
  protected readonly today = new Date().toISOString().slice(0, 10);

  protected readonly form = new FormGroup({
    first_name: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(100)] }),
    last_name: new FormControl('', { nonNullable: true }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(EMAIL)] }),
    mobile: new FormControl('', { nonNullable: true, validators: [Validators.pattern(MOBILE)] }),
    gender: new FormControl('', { nonNullable: true }),
    dob: new FormControl('', { nonNullable: true }),
  });

  protected readonly fileName = signal('');
  protected readonly rows = signal<CsvRow[]>([]);
  protected readonly validRows = computed(() => this.rows().filter(r => !r.problems.length));
  protected readonly badRows = computed(() => this.rows().filter(r => r.problems.length));
  protected readonly results = signal<{ added: number; failed: string[] } | null>(null);

  protected err(name: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[name];
    if (!c.touched || !c.errors) return null;
    if (c.errors['server']) return c.errors['server'];
    if (c.errors['required']) return 'Required.';
    if (name === 'email') return 'Enter a valid email.';
    if (name === 'mobile') return 'Use 10 to 15 digits, no spaces.';
    return 'Check this value.';
  }

  protected saveOne(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const dob = v.dob ? v.dob.split('-').reverse().join('-') : null;
    this.busy.set(true);
    this.formError.set(null);
    this.data.createEmployee(this.body({ ...v, date_of_birth: dob })).subscribe({
      next: e => this.done([e]),
      error: (e: ApiError) => {
        this.busy.set(false);
        const rest = applyServerErrors(this.form, { ...e.errors, ...(e.errors['date_of_birth'] ? { dob: e.errors['date_of_birth'] } : {}) });
        this.formError.set(rest.length ? rest.join(' ') : Object.keys(e.errors).length ? null : e.message);
      },
    });
  }

  protected saveMany(): void {
    this.busy.set(true);
    this.results.set(null);
    from(this.validRows())
      .pipe(
        concatMap(r =>
          this.data.createEmployee(r.body).pipe(
            map(e => ({ ok: e as Employee | null, why: '' })),
            catchError((e: ApiError) => of({ ok: null, why: `line ${r.line}: ${Object.values(e.errors)[0] ?? e.message}` })),
          ),
        ),
        toArray(),
      )
      .subscribe(all => {
        const added = all.flatMap(a => (a.ok ? [a.ok] : []));
        const failed = all.filter(a => !a.ok).map(a => a.why);
        if (failed.length) {
          this.busy.set(false);
          this.results.set({ added: added.length, failed });
          this.rows.set([]);
          if (added.length) this.afterAdd(added, false);
        } else {
          this.done(added);
        }
      });
  }

  private done(added: Employee[]): void {
    this.afterAdd(added, true);
  }

  private afterAdd(added: Employee[], close: boolean): void {
    const who = added.length === 1 ? added[0].first_name : `${added.length} employees`;
    if (this.sendInvite() && added.length) {
      this.invites.send(added).subscribe(states => {
        const failed = states.filter(s => s.status === 'failed').length;
        this.toast.success(`Added ${who} and sent ${added.length - failed} invite${added.length - failed === 1 ? '' : 's'}.`);
      });
    } else {
      this.toast.success(`Added ${who} to ${this.lot().name}.`);
    }
    if (close) this.closed.emit(true);
  }

  private body(v: { first_name: string; last_name: string; email: string; mobile: string; gender: string; date_of_birth: string | null }): EmployeeBody {
    return {
      first_name: v.first_name.trim(),
      last_name: v.last_name.trim() || null,
      email: v.email.trim(),
      mobile: v.mobile.trim() || null,
      gender: v.gender || null,
      date_of_birth: v.date_of_birth || null,
      company_id: this.lot().company?.id ?? 0,
      lot_id: this.lot().id,
      is_active: true,
    };
  }

  protected pick(e: Event): void {
    const file = (e.target as HTMLInputElement).files?.[0];
    this.results.set(null);
    if (!file) return;
    this.fileName.set(file.name);
    file.text().then(text => this.rows.set(this.parse(text)));
  }

  private parse(text: string): CsvRow[] {
    const lines = parseCsv(text).filter(r => r.some(c => c.trim()));
    if (!lines.length) return [];
    const head = lines[0].map(h => h.trim().toLowerCase().replace(/\s+/g, '_'));
    const at = (r: string[], k: string) => (r[head.indexOf(k)] ?? '').trim();
    return lines.slice(1).map((r, i) => {
      const v = {
        first_name: at(r, 'first_name'),
        last_name: at(r, 'last_name'),
        email: at(r, 'email'),
        mobile: at(r, 'mobile').replace(/[\s-]/g, ''),
        gender: at(r, 'gender').toLowerCase(),
        date_of_birth: at(r, 'date_of_birth') || null,
      };
      const problems: string[] = [];
      if (!v.first_name) problems.push('first name missing');
      if (!EMAIL.test(v.email)) problems.push('email not valid');
      if (v.mobile && !MOBILE.test(v.mobile)) problems.push('mobile must be 10 to 15 digits');
      if (v.gender && !['male', 'female', 'other'].includes(v.gender)) problems.push('gender must be male, female or other');
      if (v.date_of_birth && !DOB.test(v.date_of_birth)) problems.push('date of birth must be DD-MM-YYYY');
      return { line: i + 2, body: this.body(v), problems };
    });
  }

  protected template(): void {
    const csv = 'first_name,last_name,email,mobile,gender,date_of_birth\r\nAnanya,Rao,ananya.rao@example.com,9876543210,female,14-02-1999\r\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'employees-template.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }
}

/** Minimal RFC 4180 CSV parser (quoted fields, escaped quotes, CRLF). */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"' && s[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
