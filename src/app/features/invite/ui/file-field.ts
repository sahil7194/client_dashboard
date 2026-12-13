import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { FormControl } from '@angular/forms';
import { NgIcon } from '@ng-icons/core';
import type { Subscription } from 'rxjs';

import { isApiError } from '@/core/api/api-error';
import { InviteApi } from '@/core/invite/invite-api';
import type { InviteField } from '@/core/invite/invite-fields';
import { errorText } from '@/core/invite/invite-form';
import { fileExt, formatSize, uploadName } from '@/core/invite/upload-name';

const MAX_BYTES = 10 * 1024 * 1024;
/** `files` fields take at most this many. */
const MAX_FILES = 5;

interface Uploading {
  id: number;
  name: string;
  percent: number;
  sub: Subscription;
}

/**
 * Upload box for a `file` / `files` field. Files upload as soon as they are
 * picked; the control holds the stored path (or paths), never the File.
 */
@Component({
  selector: 'app-file-field',
  imports: [NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-col gap-2' },
  template: `
    @let f = field();
    <span class="field-label" [id]="inputId() + '-label'">{{ f.label }}{{ f.required ? ' *' : '' }}</span>

    @for (p of paths(); track p) {
      <div class="flex items-center gap-3 rounded-xl border border-[#abf5d1] bg-[#f3fdf8] p-3">
        @if (previews().get(p); as url) {
          <img [src]="url" alt="" class="h-12 w-10 shrink-0 rounded-md border border-border object-cover" />
        } @else {
          <span class="relative flex h-12 w-10 shrink-0 items-end justify-center rounded-md border border-border bg-white pb-1.5">
            <span class="absolute top-2 -left-1.5 rounded px-1 py-px text-[9px] font-extrabold text-white" [class]="badge(p)">{{ ext(p) }}</span>
            <span class="h-[3px] w-[22px] rounded-sm bg-border"></span>
          </span>
        }
        <span class="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
          <span class="truncate text-sm font-semibold text-navy">{{ name(p) }}</span>
          <span class="flex items-center gap-1 text-xs text-[#006644]"><ng-icon name="lucideCheck" class="size-3" />Uploaded</span>
        </span>
        <button
          type="button"
          class="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-white hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          [attr.aria-label]="'Remove ' + name(p)"
          (click)="remove(p)"
        >
          <ng-icon name="lucideX" class="size-4" />
        </button>
      </div>
    }

    @for (u of uploading(); track u.id) {
      <div class="flex items-center gap-3 rounded-xl border border-[#b3d4ff] bg-[#f4f8ff] p-3" role="status">
        <span class="relative flex h-12 w-10 shrink-0 items-end justify-center rounded-md border border-border bg-white pb-1.5">
          <span class="absolute top-2 -left-1.5 rounded px-1 py-px text-[9px] font-extrabold text-white" [class]="badge(u.name)">{{ ext(u.name) }}</span>
          <span class="h-[3px] w-[22px] rounded-sm bg-border"></span>
        </span>
        <span class="flex min-w-0 flex-1 flex-col gap-1.5">
          <span class="flex justify-between gap-2 text-sm font-semibold">
            <span class="truncate">{{ u.name }}</span><span class="text-xs text-accent-foreground">{{ u.percent }}%</span>
          </span>
          <span class="h-[5px] rounded-full bg-border"><span class="block h-[5px] rounded-full bg-primary transition-[width]" [style.width.%]="u.percent"></span></span>
        </span>
        <button
          type="button"
          class="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-white"
          [attr.aria-label]="'Cancel upload of ' + u.name"
          (click)="cancel(u)"
        >
          <ng-icon name="lucideX" class="size-4" />
        </button>
      </div>
    }

    @if (canAdd()) {
      <!-- Tablet and desktop: drop zone. -->
      <div
        class="hidden min-h-[104px] flex-wrap items-center justify-center gap-4 rounded-[14px] border-2 border-dashed p-4 transition-colors md:flex"
        [class]="dragging() ? 'border-primary bg-accent' : invalid() ? 'border-[#ff8f73] bg-[#fffaf9]' : 'border-[#b3d4ff] bg-surface-subtle'"
        (dragover)="onDragOver($event)"
        (dragleave)="dragging.set(false)"
        (drop)="onDrop($event)"
      >
        <svg width="64" height="56" viewBox="0 0 64 56" aria-hidden="true">
          <rect x="14" y="4" width="34" height="44" rx="5" fill="#fff" stroke="#b3d4ff" stroke-width="2" />
          <rect x="20" y="14" width="18" height="3" rx="1.5" fill="#dfe1e6" />
          <rect x="20" y="21" width="22" height="3" rx="1.5" fill="#dfe1e6" />
          <rect x="20" y="28" width="14" height="3" rx="1.5" fill="#dfe1e6" />
          <circle cx="46" cy="40" r="13" fill="#0065ff" />
          <path d="M46 46v-12m-5 5 5-5 5 5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
        <span class="flex flex-col gap-1 text-sm leading-snug">
          <span class="text-[#42526e]">
            <button type="button" class="font-bold text-accent-foreground hover:underline focus-visible:underline focus-visible:outline-none" (click)="pick.click()">
              Choose {{ multiple() ? 'files' : 'a file' }}
            </button>
            or drag {{ multiple() ? 'them' : 'it' }} here
          </span>
          <span class="text-xs text-muted-foreground">{{ acceptText() }}, up to 10 MB{{ multiple() ? ' each' : '' }}</span>
        </span>
        <button type="button" class="btn btn-outline h-10 px-3.5 text-[13px]" (click)="camera.click()">
          <ng-icon name="lucideCamera" class="size-4" />Use camera
        </button>
      </div>

      <!-- Mobile: two big buttons. -->
      <div class="grid grid-cols-2 gap-2.5 md:hidden">
        <button type="button" class="flex h-24 flex-col items-center justify-center gap-2 rounded-xl bg-primary text-sm font-bold text-white active:translate-y-px" (click)="camera.click()">
          <ng-icon name="lucideCamera" class="size-[26px]" />Take a photo
        </button>
        <button
          type="button"
          class="flex h-24 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#b3d4ff] bg-surface-subtle text-sm font-bold text-accent-foreground active:translate-y-px"
          (click)="pick.click()"
        >
          <ng-icon name="lucideUpload" class="size-[26px]" />Choose a file
        </button>
      </div>
    }

    <input #pick type="file" class="sr-only" tabindex="-1" aria-hidden="true" [accept]="f.accept ?? ''" [multiple]="multiple()" (change)="onPicked($event)" />
    <input #camera type="file" class="sr-only" tabindex="-1" aria-hidden="true" accept="image/*" capture="environment" (change)="onCaptured($event)" />

    @if (message(); as m) {
      <p class="field-error flex items-center gap-1.5" role="alert"><ng-icon name="lucideCircleAlert" class="size-3.5 shrink-0" />{{ m }}</p>
    } @else if (f.hint) {
      <p class="field-hint">{{ f.hint }}</p>
    }

    @if (review(); as r) {
      <div class="fixed inset-0 z-50 flex flex-col bg-[#091e42] text-white" role="dialog" aria-modal="true" aria-label="Check your photo">
        <div class="flex items-center justify-between px-4 py-3.5">
          <button type="button" class="flex size-10 items-center justify-center rounded-full bg-white/12" aria-label="Cancel" (click)="closeReview()">
            <ng-icon name="lucideX" class="size-[18px]" />
          </button>
          <span class="text-base font-bold">Check your photo</span>
          <span class="w-10"></span>
        </div>
        <div class="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-5 py-2">
          <img [src]="r.url" alt="The photo you just took" class="max-h-[60vh] max-w-full rounded-2xl object-contain" />
          <div class="flex w-full max-w-sm flex-col gap-2">
            <span class="flex items-center gap-2.5 rounded-xl bg-white/8 px-3 py-2.5 text-sm text-[#dfe1e6]"><ng-icon name="lucideScan" class="size-[18px] text-ring" />Are all four corners in view?</span>
            <span class="flex items-center gap-2.5 rounded-xl bg-white/8 px-3 py-2.5 text-sm text-[#dfe1e6]"><ng-icon name="lucideEye" class="size-[18px] text-ring" />Can you read the text clearly?</span>
          </div>
        </div>
        <div class="mx-auto grid w-full max-w-md grid-cols-2 gap-2.5 px-4 pt-3.5 pb-7">
          <button type="button" class="btn h-[52px] bg-white/12 text-white hover:bg-white/20" (click)="retake()">
            <ng-icon name="lucideRefreshCw" class="size-[18px]" />Retake
          </button>
          <button type="button" class="btn btn-primary h-[52px]" (click)="usePhoto()">
            <ng-icon name="lucideCheck" class="size-[18px]" />Use this photo
          </button>
        </div>
      </div>
    }
  `,
})
export class FileField implements OnInit {
  readonly field = input.required<InviteField>();
  readonly control = input.required<FormControl<unknown>>();
  readonly token = input.required<string>();
  readonly inputId = input.required<string>();

  protected readonly pick = viewChild.required<ElementRef<HTMLInputElement>>('pick');
  protected readonly camera = viewChild.required<ElementRef<HTMLInputElement>>('camera');

  private readonly api = inject(InviteApi);
  private readonly destroyRef = inject(DestroyRef);

  private readonly tick = signal(0);
  readonly uploading = signal<Uploading[]>([]);
  readonly localError = signal<string | null>(null);
  readonly dragging = signal(false);
  /** Object URLs of images picked in this visit, by stored path, for thumbnails. */
  readonly previews = signal(new Map<string, string>());
  /** A camera photo waiting for "Use this photo". */
  readonly review = signal<{ file: File; url: string } | null>(null);
  private nextId = 0;

  readonly multiple = computed(() => this.field().kind === 'files');
  readonly paths = computed<string[]>(() => {
    this.tick();
    const v = this.control().value;
    if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string');
    return typeof v === 'string' && v ? [v] : [];
  });
  readonly canAdd = computed(() => {
    const taken = this.paths().length + this.uploading().length;
    return this.multiple() ? taken < MAX_FILES : taken === 0;
  });
  readonly invalid = computed(() => {
    this.tick();
    const c = this.control();
    return c.touched && c.invalid && !this.uploading().length;
  });
  readonly message = computed(() => this.localError() ?? (this.invalid() ? errorText(this.field(), this.control().errors) : null));
  readonly acceptText = computed(() => ((this.field().accept ?? '').includes('pdf') ? 'JPG, PNG or PDF' : 'JPG or PNG'));

  ngOnInit(): void {
    this.control()
      .events.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.tick.update(n => n + 1));
    this.destroyRef.onDestroy(() => {
      this.uploading().forEach(u => u.sub.unsubscribe());
      this.previews().forEach(url => URL.revokeObjectURL(url));
    });
  }

  name(path: string): string {
    return uploadName(path);
  }

  ext(name: string): string {
    return fileExt(name);
  }

  badge(name: string): string {
    return fileExt(name) === 'PDF' ? 'bg-destructive' : 'bg-primary';
  }

  onPicked(e: Event): void {
    const input = e.target as HTMLInputElement;
    this.accept(Array.from(input.files ?? []));
    input.value = '';
  }

  onCaptured(e: Event): void {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.closeReview();
    this.review.set({ file, url: URL.createObjectURL(file) });
  }

  retake(): void {
    this.closeReview();
    this.camera().nativeElement.click();
  }

  usePhoto(): void {
    const r = this.review();
    if (!r) return;
    this.review.set(null);
    this.upload(r.file, r.url);
  }

  closeReview(): void {
    const r = this.review();
    if (r) URL.revokeObjectURL(r.url);
    this.review.set(null);
  }

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.dragging.set(true);
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragging.set(false);
    this.accept(Array.from(e.dataTransfer?.files ?? []));
  }

  remove(path: string): void {
    const c = this.control();
    c.setValue(this.multiple() ? this.paths().filter(p => p !== path) : null);
    c.markAsTouched();
    const url = this.previews().get(path);
    if (url) {
      URL.revokeObjectURL(url);
      this.previews.update(m => {
        const next = new Map(m);
        next.delete(path);
        return next;
      });
    }
  }

  cancel(u: Uploading): void {
    u.sub.unsubscribe();
    this.uploading.update(list => list.filter(x => x.id !== u.id));
  }

  private accept(files: File[]): void {
    this.localError.set(null);
    if (!files.length) return;
    const room = this.multiple() ? MAX_FILES - this.paths().length - this.uploading().length : 1;
    if (files.length > room) {
      this.localError.set(this.multiple() ? `You can add ${room} more file${room === 1 ? '' : 's'} here.` : 'Choose one file.');
      files = files.slice(0, Math.max(room, 0));
    }
    const allowed = (this.field().accept ?? '').split(',').filter(Boolean);
    for (const file of files) {
      if (allowed.length && !allowed.includes(file.type)) {
        this.localError.set(`${file.name} isn’t accepted. Upload a ${this.acceptText()}.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        this.localError.set(`${file.name} is ${formatSize(file.size)}. Files can be up to 10 MB.`);
        continue;
      }
      this.upload(file, file.type.startsWith('image/') ? URL.createObjectURL(file) : null);
    }
  }

  private upload(file: File, previewUrl: string | null): void {
    const id = this.nextId++;
    const entry: Uploading = { id, name: file.name, percent: 0, sub: undefined as unknown as Subscription };
    entry.sub = this.api.upload(this.token(), file).subscribe({
      next: e => {
        if (e.kind === 'progress') {
          this.uploading.update(list => list.map(u => (u.id === id ? { ...u, percent: e.percent } : u)));
          return;
        }
        const c = this.control();
        c.setValue(this.multiple() ? [...this.paths(), e.file.path] : e.file.path);
        c.markAsTouched();
        if (previewUrl) this.previews.update(m => new Map(m).set(e.file.path, previewUrl));
        this.uploading.update(list => list.filter(u => u.id !== id));
      },
      error: err => {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        this.uploading.update(list => list.filter(u => u.id !== id));
        this.localError.set(isApiError(err) ? err.message : `${file.name} didn’t upload. Try again.`);
      },
    });
    this.uploading.update(list => [...list, entry]);
  }
}
