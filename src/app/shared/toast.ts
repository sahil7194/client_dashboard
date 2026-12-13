import { Component, inject, Injectable, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

export interface Toast {
  id: number;
  kind: 'success' | 'error' | 'info';
  text: string;
}

/** Short messages after an action, shown bottom-right (bottom on phones). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private seq = 0;

  success(text: string): void {
    this.push('success', text);
  }
  error(text: string): void {
    this.push('error', text);
  }
  info(text: string): void {
    this.push('info', text);
  }
  dismiss(id: number): void {
    this.toasts.update(all => all.filter(t => t.id !== id));
  }

  private push(kind: Toast['kind'], text: string): void {
    const id = ++this.seq;
    this.toasts.update(all => [...all.slice(-2), { id, kind, text }]);
    setTimeout(() => this.dismiss(id), kind === 'error' ? 7000 : 4000);
  }
}

@Component({
  selector: 'app-toast-outlet',
  imports: [NgIcon],
  template: `
    <div class="pointer-events-none fixed inset-x-3 bottom-20 z-[60] flex flex-col items-center gap-2 md:inset-x-auto md:right-6 md:bottom-6 md:items-end" role="status" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div class="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl bg-ink px-4 py-3 text-sm text-white shadow-[0_10px_30px_rgba(9,30,66,0.35)]">
          <ng-icon [name]="t.kind === 'success' ? 'lucideCircleCheck' : t.kind === 'error' ? 'lucideTriangleAlert' : 'lucideSparkles'" size="18"
            [class]="t.kind === 'success' ? 'mt-px text-[#57d9a3]' : t.kind === 'error' ? 'mt-px text-[#ff8f73]' : 'mt-px text-[#4c9aff]'" />
          <span class="flex-1 leading-5">{{ t.text }}</span>
          <button type="button" class="-m-1 rounded p-1 text-subtle hover:text-white" (click)="toast.dismiss(t.id)" aria-label="Dismiss">
            <ng-icon name="lucideX" size="15" />
          </button>
        </div>
      }
    </div>
  `,
})
export class ToastOutlet {
  protected readonly toast = inject(ToastService);
}
