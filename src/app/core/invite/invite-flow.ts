import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray } from '@angular/forms';
import { merge, type Observable, Subscription, tap } from 'rxjs';

import { isApiError } from '../api/api-error';
import { VERIFICATION_TYPES, type VerificationTypeKey } from '../models';
import { INVITE_CONFIG, PERSONAL_SECTIONS, sectionFields, type InviteField } from './invite-fields';
import { buildGroup, type FieldGroup, localNow, toApiDate, toBody } from './invite-form';
import { InviteApi } from './invite-api';
import type { InviteDetails, InviteDraft, InviteReceipt, InviteSubmitBody } from './invite.types';

export type StepKey = 'personal' | VerificationTypeKey | 'review';

export interface StepDef {
  key: StepKey;
  title: string;
  /** Short label for the tablet strip. */
  short: string;
  description: string;
  icon: string;
  tileClass: string;
  iconClass: string;
  minutes: number;
}

export type SaveState = 'idle' | 'saving' | 'saved' | 'error';

const PERSONAL_STEP: StepDef = {
  key: 'personal',
  title: 'Personal details',
  short: 'Personal',
  description: 'As they appear on your government ID. Fields marked * are required.',
  icon: 'lucideUser',
  tileClass: 'bg-[#e9f2ff]',
  iconClass: 'text-[#0065ff]',
  minutes: 2,
};

const REVIEW_STEP: StepDef = {
  key: 'review',
  title: 'Review and submit',
  short: 'Review',
  description: 'Check everything once, then sign and submit.',
  icon: 'lucideClipboardCheck',
  tileClass: 'bg-[#f4f5f7]',
  iconClass: 'text-[#42526e]',
  minutes: 1,
};

const MINUTES: Record<VerificationTypeKey, number> = {
  identity: 2, address: 2, icr: 2, education: 3, employment: 4, reference: 2, pcc: 3, document: 2,
};

/**
 * State of one candidate's invite: the step list, a form per step, where the
 * candidate is, and saving / submitting. Provided by the invite page.
 */
@Injectable()
export class InviteFlow {
  private readonly api = inject(InviteApi);
  private readonly destroyRef = inject(DestroyRef);

  readonly invite = signal<InviteDetails | null>(null);
  readonly view = signal<'welcome' | 'form' | 'done'>('welcome');
  readonly index = signal(0);
  /** Furthest step the candidate has reached; steps up to it can be opened. */
  readonly reached = signal(0);
  readonly saveState = signal<SaveState>('idle');
  readonly receipt = signal<InviteReceipt | null>(null);
  /** Steps where "Save and continue" was pressed with errors, to show the summary alert. */
  readonly attempted = signal<ReadonlySet<StepKey>>(new Set());

  readonly steps = computed<StepDef[]>(() => {
    const checks = this.invite()?.checks ?? [];
    const typed = VERIFICATION_TYPES.filter(t => checks.includes(t.key)).map(
      (t): StepDef => ({
        key: t.key,
        title: t.title,
        short: t.label,
        description: t.description,
        icon: t.icon,
        tileClass: t.tileClass,
        iconClass: t.iconClass,
        minutes: MINUTES[t.key],
      }),
    );
    return [PERSONAL_STEP, ...typed, REVIEW_STEP];
  });
  readonly current = computed(() => this.steps()[this.index()]);
  readonly totalMinutes = computed(() => this.steps().reduce((n, s) => n + s.minutes, 0));
  readonly minutesLeft = computed(() => this.steps().slice(this.index()).reduce((n, s) => n + s.minutes, 0));

  personal!: FieldGroup;
  readonly checkForms = new Map<VerificationTypeKey, FormArray<FieldGroup>>();
  readonly personalFields: InviteField[] = sectionFields(PERSONAL_SECTIONS);

  /** Bumped when any form's status changes, so `complete` recomputes. */
  private readonly tick = signal(0);
  private statusSub?: Subscription;

  /** Steps whose form is valid (review counts once every other step is). */
  readonly complete = computed<boolean[]>(() => {
    this.tick();
    const steps = this.steps();
    const done = steps.map(s => (s.key === 'review' ? false : this.formFor(s.key).valid));
    done[steps.length - 1] = false;
    return done;
  });
  readonly doneCount = computed(() => this.complete().filter(Boolean).length);
  /** Every step but review. */
  readonly fillableCount = computed(() => this.steps().length - 1);
  readonly allDone = computed(() => this.doneCount() === this.fillableCount());

  // Declaration on the review step.
  readonly accuracy = signal(false);
  readonly authorisation = signal(false);
  readonly signature = signal('');
  readonly submitting = signal(false);
  readonly submitTried = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly signed = computed(() => this.accuracy() && this.authorisation() && this.signature().trim().length > 1);
  readonly canSubmit = computed(() => this.allDone() && this.signed() && !this.submitting());

  /** Index of a step by key, for "Edit" links on the review page. */
  indexOf(key: StepKey): number {
    return this.steps().findIndex(s => s.key === key);
  }

  /** Submits if the declaration is complete; otherwise shows what's missing. */
  trySubmit(): void {
    this.submitTried.set(true);
    if (!this.canSubmit()) return;
    this.submitting.set(true);
    this.submitError.set(null);
    this.submit(this.signature()).subscribe({
      next: () => this.submitting.set(false),
      error: err => {
        this.submitting.set(false);
        this.submitError.set(isApiError(err) ? err.message : 'Something went wrong. Try again.');
      },
    });
  }

  init(invite: InviteDetails): void {
    this.invite.set(invite);
    const draft = invite.draft;
    const c = invite.candidate;
    this.personal = buildGroup(this.personalFields, {
      first_name: c.first_name,
      last_name: c.last_name ?? '',
      mobile: c.mobile ?? '',
      ...(draft?.personal ?? {}),
      email: c.email,
    });
    this.checkForms.clear();
    for (const key of invite.checks) {
      const fields = sectionFields(INVITE_CONFIG[key].sections);
      const saved = draft?.checks[key] ?? [{}];
      this.checkForms.set(key, new FormArray(saved.map(v => buildGroup(fields, v))));
    }
    this.watchStatus();

    if (invite.status === 'submitted') {
      this.receipt.set(invite.receipt);
      this.view.set('done');
    } else if (draft) {
      const i = Math.max(0, this.steps().findIndex(s => s.key === draft.step));
      this.reached.set(Math.min(Math.max(draft.reached, i), this.steps().length - 1));
      this.index.set(i);
      this.view.set('form');
    }
  }

  start(): void {
    this.view.set('form');
    scrollTop();
  }

  formFor(key: StepKey): FieldGroup | FormArray<FieldGroup> {
    return key === 'personal' ? this.personal : this.checkForms.get(key as VerificationTypeKey)!;
  }

  canOpen(i: number): boolean {
    if (i === this.steps().length - 1) return this.allDone();
    return i <= this.reached();
  }

  goTo(i: number): void {
    if (!this.canOpen(i) || i === this.index()) return;
    this.save().subscribe({ error: () => undefined });
    this.index.set(i);
    scrollTop();
  }

  back(): void {
    if (this.index() === 0) {
      this.view.set('welcome');
    } else {
      this.index.update(i => i - 1);
    }
    scrollTop();
  }

  /** Validates the step; if it passes, saves and moves on. Returns false when the step has errors. */
  next(): boolean {
    const step = this.current();
    const form = this.formFor(step.key);
    form.markAllAsTouched();
    this.tick.update(n => n + 1);
    if (form.invalid) {
      this.attempted.update(s => new Set(s).add(step.key));
      return false;
    }
    const i = this.index() + 1;
    this.reached.update(r => Math.max(r, i));
    this.index.set(i);
    this.save().subscribe({ error: () => undefined });
    scrollTop();
    return true;
  }

  addEntry(key: VerificationTypeKey): void {
    const fields = sectionFields(INVITE_CONFIG[key].sections);
    this.checkForms.get(key)!.push(buildGroup(fields));
  }

  removeEntry(key: VerificationTypeKey, i: number): void {
    const arr = this.checkForms.get(key)!;
    if (arr.length > 1) arr.removeAt(i);
  }

  /** Error count in a step, for the summary alert. */
  errorCount(key: StepKey): number {
    this.tick();
    const groups = key === 'personal' ? [this.personal] : (this.checkForms.get(key as VerificationTypeKey)?.controls ?? []);
    return groups.reduce((n, g) => n + Object.values(g.controls).filter(c => c.invalid).length, 0);
  }

  save(): Observable<InviteDraft> {
    const invite = this.invite()!;
    const draft: InviteDraft = {
      step: this.current().key,
      reached: this.reached(),
      personal: this.personal.getRawValue(),
      checks: Object.fromEntries([...this.checkForms].map(([k, arr]) => [k, arr.getRawValue()])),
    };
    this.saveState.set('saving');
    return this.api.saveDraft(invite.token, draft).pipe(
      tap({ next: () => this.saveState.set('saved'), error: () => this.saveState.set('error') }),
    );
  }

  submit(signature: string): Observable<InviteReceipt> {
    const invite = this.invite()!;
    const personal = toBody(this.personalFields, this.personal.getRawValue());
    personal['date_of_birth'] = toApiDate(this.personal.controls['date_of_birth'].value);
    const verifications: InviteSubmitBody['verifications'] = {};
    for (const [key, arr] of this.checkForms) {
      const fields = sectionFields(INVITE_CONFIG[key].sections);
      verifications[key] = arr.getRawValue().map(raw => {
        const body = toBody(fields, raw);
        if (key === 'reference') body['source'] = 'Given by candidate';
        return body;
      });
    }
    const body: InviteSubmitBody = {
      personal,
      verifications,
      consent: { accuracy: true, authorisation: true, signature: signature.trim(), signed_at: localNow() },
    };
    return this.api.submit(invite.token, body).pipe(
      tap(receipt => {
        this.receipt.set(receipt);
        this.view.set('done');
        scrollTop();
      }),
    );
  }

  private watchStatus(): void {
    this.statusSub?.unsubscribe();
    const sources = [this.personal.statusChanges, ...[...this.checkForms.values()].map(a => a.statusChanges)];
    this.statusSub = merge(...sources)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.tick.update(n => n + 1));
    this.tick.update(n => n + 1);
  }
}

function scrollTop(): void {
  if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
}
