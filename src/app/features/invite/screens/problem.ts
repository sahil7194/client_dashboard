import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

import { Brand } from '../ui/brand';

export type ProblemKind = 'expired' | 'invalid' | 'offline';

/** Full-page message when the form can't open: expired or wrong link, or no connection. */
@Component({
  selector: 'app-problem',
  imports: [NgIcon, Brand],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-dvh flex-col bg-background' },
  template: `
    <div class="px-5 pt-5 md:px-8"><app-brand /></div>
    <main class="mx-auto flex w-full max-w-[520px] flex-1 flex-col items-center justify-center px-5 py-10 text-center">
      <svg viewBox="0 0 200 160" class="w-[180px]" aria-hidden="true">
        <circle cx="100" cy="80" r="64" [attr.fill]="c().bg" />
        @switch (kind()) {
          @case ('expired') {
            <path d="M74 44h52M74 116h52M80 44c0 22 40 22 40 36s-40 14-40 36M120 44c0 22-40 22-40 36s40 14 40 36" fill="none" stroke="#b76e00" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" />
            <path d="M88 108c4-6 20-6 24 0z" fill="#ffc400" />
          }
          @case ('invalid') {
            <path d="M82 92l-8 8a14 14 0 0 1-20-20l14-14a14 14 0 0 1 20 0M118 68l8-8a14 14 0 0 1 20 20l-14 14a14 14 0 0 1-20 0" fill="none" stroke="#de350b" stroke-width="6" stroke-linecap="round" />
            <path d="M86 60l-6-10M100 56v-12M114 60l6-10M86 100l-6 10M100 104v12M114 100l6 10" stroke="#ff8f73" stroke-width="4" stroke-linecap="round" />
          }
          @default {
            <path d="M62 92a26 26 0 0 1 8-51 34 34 0 0 1 64 8 22 22 0 0 1 6 43z" fill="#fff" stroke="#5e6c84" stroke-width="5" stroke-linejoin="round" />
            <path d="M90 66l20 20m0-20L90 86" stroke="#de350b" stroke-width="6" stroke-linecap="round" />
          }
        }
      </svg>
      <h1 class="m-0 mt-6 text-2xl leading-tight font-extrabold tracking-tight text-navy md:text-[28px]">{{ c().title }}</h1>
      <p class="m-0 mt-3 text-base leading-relaxed text-muted-foreground">{{ c().text }}</p>

      <div class="mt-7 flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
        @if (kind() === 'offline') {
          <button type="button" class="btn btn-primary h-12 px-6" (click)="retry.emit()">
            <ng-icon name="lucideRefreshCw" class="size-[18px]" />Try again
          </button>
        } @else if (hrEmail()) {
          <a class="btn btn-primary h-12 px-6" [href]="mailto()">
            <ng-icon name="lucideMail" class="size-[18px]" />{{ kind() === 'expired' ? 'Email HR for a new link' : 'Email HR' }}
          </a>
        }
      </div>
      @if (kind() === 'invalid') {
        <p class="m-0 mt-5 flex items-center gap-2 rounded-xl bg-muted px-3.5 py-2.5 text-[13px] text-[#42526e]">
          <ng-icon name="lucideLightbulb" class="size-4 shrink-0 text-[#b76e00]" />Copy the whole link from your email, or tap it there.
        </p>
      }
    </main>
  `,
})
export class Problem {
  readonly kind = input.required<ProblemKind>();
  readonly hrEmail = input<string | null>(null);
  readonly retry = output<void>();

  readonly c = computed(() => {
    switch (this.kind()) {
      case 'expired':
        return { bg: '#fff7e6', title: 'This link has expired', text: 'For your security, invite links only work for a limited time. Ask HR to send you a new one; anything you saved will still be there.' };
      case 'invalid':
        return { bg: '#ffebe6', title: 'We couldn’t open this link', text: 'The link may be incomplete or mistyped. Open it again from the email we sent you.' };
      default:
        return { bg: '#ebecf0', title: 'We can’t reach the server', text: 'Check your internet connection, then try again. Nothing you’ve saved is lost.' };
    }
  });

  readonly mailto = computed(() => {
    const subject = this.kind() === 'expired' ? 'New background verification link' : 'Background verification link';
    return `mailto:${this.hrEmail()}?subject=${encodeURIComponent(subject)}`;
  });
}
