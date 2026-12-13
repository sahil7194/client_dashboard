import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type FormControl, ReactiveFormsModule } from '@angular/forms';
import { NgIcon } from '@ng-icons/core';
import { distinctUntilChanged, map, of, skip, startWith, switchMap } from 'rxjs';

import { InviteApi } from '@/core/invite/invite-api';
import { fieldIcon, type InviteField, OPTION_ICONS } from '@/core/invite/invite-fields';
import { errorText, type FieldGroup } from '@/core/invite/invite-form';
import type { Ref } from '@/core/models';
import { FileField } from './file-field';

/** One labelled input for an `InviteField`, bound to its control in `group`. */
@Component({
  selector: 'app-field',
  imports: [ReactiveFormsModule, NgIcon, FileField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-col gap-1.5', '[class.sm:col-span-2]': 'field().span === 2' },
  template: `
    @let f = field();
    @let c = control();
    @if (f.kind === 'file' || f.kind === 'files') {
      <app-file-field [field]="f" [control]="c" [token]="token()" [inputId]="id()" />
    } @else if (f.kind === 'select' && f.display === 'radios') {
      <span class="field-label" [id]="id() + '-label'">{{ label() }}</span>
      <div
        role="radiogroup"
        class="grid max-w-[520px] grid-cols-3 gap-2.5"
        [attr.aria-labelledby]="id() + '-label'"
        [attr.aria-invalid]="!!error() || null"
      >
        @for (o of f.options; track o) {
          <label
            class="flex h-12 cursor-pointer items-center gap-2.5 rounded-[10px] border px-3.5 text-[15px] transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            [class]="
              value() === o
                ? 'border-2 border-primary bg-accent font-semibold text-accent-foreground'
                : 'border-input text-body hover:bg-muted'
            "
          >
            <input type="radio" class="sr-only" [formControl]="c" [value]="o" [name]="id()" [attr.name]="id()" />
            <span
              class="size-[18px] shrink-0 rounded-full border-2"
              [class]="value() === o ? 'border-[5px] border-primary bg-white' : 'border-input'"
            ></span>
            {{ o }}
          </label>
        }
      </div>
    } @else if (f.kind === 'select' && f.display === 'cards') {
      <span class="field-label" [id]="id() + '-label'">{{ label() }}</span>
      <div
        role="radiogroup"
        class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5"
        [attr.aria-labelledby]="id() + '-label'"
      >
        @for (o of f.options; track o) {
          @let on = value() === o;
          <label
            class="flex cursor-pointer flex-col items-center gap-2 rounded-xl border px-1.5 pt-3.5 pb-3 text-center transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
            [class]="on ? 'border-2 border-primary bg-[#f4f8ff]' : 'border-border bg-white hover:bg-surface-subtle'"
          >
            <input type="radio" class="sr-only" [formControl]="c" [value]="o" [name]="id()" [attr.name]="id()" />
            <span
              class="flex size-[38px] items-center justify-center rounded-[10px]"
              [class]="on ? 'bg-primary text-white' : 'bg-muted text-[#42526e]'"
            >
              <ng-icon [name]="optionIcon(o)" class="size-5" />
            </span>
            <span class="text-[13px] font-semibold" [class]="on ? 'text-accent-foreground' : 'text-body'">{{ o }}</span>
          </label>
        }
      </div>
    } @else {
      <label class="field-label" [for]="id()">{{ label() }}</label>
      <div class="relative">
        @if (icon(); as i) {
          <ng-icon
            [name]="i"
            class="pointer-events-none absolute top-[15px] left-3.5 size-[18px]"
            [class]="f.readonly ? 'text-[#97a0af]' : 'text-muted-foreground'"
          />
        }
        @switch (f.kind) {
          @case ('textarea') {
            <textarea
              class="field-input"
              rows="3"
              [id]="id()"
              [formControl]="c"
              [placeholder]="f.placeholder ?? ''"
              [attr.autocomplete]="f.autocomplete ?? null"
              [attr.aria-invalid]="!!error() || null"
              [attr.aria-describedby]="describedBy()"
            ></textarea>
          }
          @case ('select') {
            <select
              class="field-input appearance-none pe-10"
              [style.padding-inline-start.px]="icon() ? 42 : null"
              [id]="id()"
              [formControl]="c"
              [attr.aria-invalid]="!!error() || null"
              [attr.aria-describedby]="describedBy()"
            >
              <option value="" disabled>Choose…</option>
              @for (o of f.options; track o) {
                <option [value]="o">{{ o }}</option>
              }
            </select>
            <ng-icon name="lucideChevronDown" class="pointer-events-none absolute top-[15px] right-3.5 size-[18px] text-muted-foreground" />
          }
          @case ('ref') {
            <select
              class="field-input appearance-none pe-10"
              [id]="id()"
              [formControl]="c"
              [compareWith]="sameRef"
              [attr.aria-invalid]="!!error() || null"
              [attr.aria-describedby]="describedBy()"
            >
              <option [ngValue]="null" disabled>{{ waitingForParent() ? 'Pick a state first' : 'Choose…' }}</option>
              @for (o of options(); track o.id) {
                <option [ngValue]="o">{{ o.name }}</option>
              }
            </select>
            <ng-icon name="lucideChevronDown" class="pointer-events-none absolute top-[15px] right-3.5 size-[18px] text-muted-foreground" />
          }
          @case ('tel') {
            <div
              class="flex h-12 overflow-hidden rounded-[10px] border bg-white focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
              [class]="error() ? 'border-destructive ring-3 ring-destructive/20' : 'border-input'"
            >
              <span class="flex items-center gap-1.5 border-e border-input bg-muted px-3 text-[15px] font-semibold text-[#42526e]">
                <ng-icon name="lucideSmartphone" class="size-4" />+91
              </span>
              <input
                type="tel"
                inputmode="tel"
                class="min-w-0 flex-1 bg-transparent px-3.5 text-[15px] text-navy outline-none placeholder:text-muted-foreground"
                [id]="id()"
                [formControl]="c"
                [placeholder]="f.placeholder ?? ''"
                [attr.autocomplete]="f.autocomplete ?? null"
                [attr.aria-invalid]="!!error() || null"
                [attr.aria-describedby]="describedBy()"
              />
            </div>
          }
          @default {
            <input
              class="field-input"
              [style.padding-inline-start.px]="icon() ? 42 : null"
              [style.padding-inline-end.px]="f.readonly ? 40 : null"
              [id]="id()"
              [type]="f.kind === 'number' ? 'text' : f.kind"
              [attr.inputmode]="f.kind === 'number' || f.pattern ? 'numeric' : null"
              [formControl]="c"
              [placeholder]="f.placeholder ?? ''"
              [attr.autocomplete]="f.autocomplete ?? null"
              [attr.aria-invalid]="!!error() || null"
              [attr.aria-describedby]="describedBy()"
            />
            @if (f.readonly) {
              <ng-icon name="lucideLock" class="pointer-events-none absolute top-[15px] right-3.5 size-[18px] text-[#97a0af]" />
            }
          }
        }
      </div>
    }

    @if (f.kind !== 'file' && f.kind !== 'files') {
      @if (error(); as e) {
        <p [id]="id() + '-error'" class="field-error flex items-center gap-1.5">
          <ng-icon name="lucideCircleAlert" class="size-3.5 shrink-0" />{{ e }}
        </p>
      } @else if (f.hint) {
        <p [id]="id() + '-hint'" class="field-hint">{{ f.hint }}</p>
      }
    }
  `,
})
export class Field implements OnInit {
  readonly field = input.required<InviteField>();
  readonly group = input.required<FieldGroup>();
  readonly token = input.required<string>();
  /** Makes ids unique when the same field appears in several entries. */
  readonly idPrefix = input('f');

  private readonly api = inject(InviteApi);
  private readonly destroyRef = inject(DestroyRef);

  /** Bumped on any control event (value, touched, status), so the signals below refresh. */
  private readonly tick = signal(0);
  readonly options = signal<Ref[]>([]);
  readonly waitingForParent = signal(false);

  readonly control = computed(() => this.group().controls[this.field().key] as FormControl<unknown>);
  readonly id = computed(() => `${this.idPrefix()}-${this.field().key}`);
  readonly icon = computed(() => fieldIcon(this.field()));
  readonly label = computed(() => this.field().label + (this.field().required ? ' *' : ''));
  readonly value = computed(() => {
    this.tick();
    return this.control().value;
  });
  readonly error = computed(() => {
    this.tick();
    const c = this.control();
    return c.touched && c.invalid ? errorText(this.field(), c.errors) : null;
  });
  readonly describedBy = computed(() =>
    this.error() ? this.id() + '-error' : this.field().hint ? this.id() + '-hint' : null,
  );

  readonly sameRef = (a: Ref | null, b: Ref | null) => (a?.id ?? null) === (b?.id ?? null);

  ngOnInit(): void {
    this.control()
      .events.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.tick.update(n => n + 1));
    this.loadOptions();
  }

  optionIcon(o: string): string {
    return OPTION_ICONS[o] ?? 'lucideFileText';
  }

  private loadOptions(): void {
    const f = this.field();
    if (f.kind !== 'ref' || !f.ref) return;
    const table = f.ref;
    const parent = f.parent ? this.group().controls[f.parent.key] : null;
    const parentRef$ = parent
      ? parent.valueChanges.pipe(
          startWith(parent.value),
          map(v => (v as Ref | null)?.id ?? null),
          distinctUntilChanged(),
        )
      : of(null);

    if (parent) {
      // A new state makes the chosen district wrong: clear it (not on first load).
      parentRef$.pipe(skip(1), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.control().setValue(null));
    }

    parentRef$
      .pipe(
        switchMap(parentId => {
          this.waitingForParent.set(!!parent && parentId === null);
          if (parent && parentId === null) return of([]);
          const filters = parent && f.parent ? { [f.parent.param]: parentId as number } : {};
          return this.api.options(this.token(), table, filters);
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({ next: rows => this.options.set(rows), error: () => this.options.set([]) });
  }
}
