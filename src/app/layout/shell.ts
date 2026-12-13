import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { filter } from 'rxjs';

import { AuthService } from '@/core/auth/auth.service';
import { resetDemo } from '@/core/demo/demo-data';
import { Avatar } from '@/shared/ui';

import { environment } from '../../environments/environment';

interface NavItem {
  path: string;
  label: string;
  icon: string;
  /** Shown in the phone's bottom bar (it has room for five). */
  bottom: boolean;
}

const NAV: NavItem[] = [
  { path: '/dashboard', label: 'Dashboard', icon: 'lucideLayoutGrid', bottom: true },
  { path: '/lots', label: 'Lots', icon: 'lucidePackage', bottom: true },
  { path: '/employees', label: 'Employees', icon: 'lucideUsers', bottom: true },
  { path: '/verifications', label: 'Verifications', icon: 'lucideShieldCheck', bottom: true },
  { path: '/invites', label: 'Invites', icon: 'lucideSend', bottom: false },
  { path: '/reports', label: 'Reports', icon: 'lucideFileText', bottom: true },
];

/**
 * Signed-in frame. Desktop (≥1024px): navy sidebar + top bar. Tablet: dark top bar and a
 * row of tabs. Phone (<768px): dark top bar, a menu sheet, and a bottom tab bar.
 */
@Component({
  selector: 'app-shell',
  imports: [NgTemplateOutlet, RouterOutlet, RouterLink, RouterLinkActive, NgIcon, Avatar],
  template: `
    <a href="#main" class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
    <div class="flex min-h-dvh">
      <!-- Desktop sidebar -->
      <aside class="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-ink text-white lg:flex">
        <ng-container [ngTemplateOutlet]="sideNav" />
      </aside>

      <div class="flex min-w-0 flex-1 flex-col">
        <!-- Desktop top bar -->
        <header class="sticky top-0 z-30 hidden h-[68px] items-center gap-4 border-b border-line bg-white/90 px-8 backdrop-blur lg:flex">
          <form class="flex h-10 w-full max-w-md items-center gap-2 rounded-[10px] border border-field bg-canvas px-3" (submit)="search($event, q.value)" role="search">
            <ng-icon name="lucideSearch" size="17" class="text-muted" />
            <input #q class="h-full min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted" placeholder="Search employees by name or email" aria-label="Search employees" />
          </form>
          <span class="flex-1"></span>
          @if (envBadge) {
            <span class="rounded-md bg-[#fff7e6] px-2 py-1 text-[11px] font-bold tracking-wide text-[#974f0c] uppercase">{{ envBadge }}</span>
          }
          <a routerLink="/invites" class="relative flex size-10 items-center justify-center rounded-[10px] text-body hover:bg-canvas" aria-label="Invites">
            <ng-icon name="lucideBell" size="19" />
          </a>
          <span class="flex items-center gap-2.5 border-l border-line ps-4">
            <app-avatar [name]="profile()?.name || '?'" [id]="7" [size]="36" />
            <span class="flex flex-col leading-tight">
              <span class="text-sm font-semibold whitespace-nowrap">{{ profile()?.name }}</span>
              <span class="text-xs whitespace-nowrap text-muted">{{ profile()?.company || profile()?.email }}</span>
            </span>
          </span>
        </header>

        <!-- Tablet / phone top bar -->
        <header class="sticky top-0 z-30 bg-ink text-white lg:hidden">
          <div class="flex h-[60px] items-center gap-3 px-4">
            <button type="button" class="-ms-1 flex size-10 items-center justify-center rounded-[10px] hover:bg-ink-2 md:hidden" (click)="menuOpen.set(true)" aria-label="Open menu">
              <ng-icon name="lucideMenu" size="22" />
            </button>
            <a routerLink="/dashboard" class="flex items-center gap-2 text-white">
              <ng-container [ngTemplateOutlet]="logo" />
            </a>
            <span class="flex-1"></span>
            <a routerLink="/invites" class="flex size-10 items-center justify-center rounded-[10px] text-white hover:bg-ink-2" aria-label="Invites"><ng-icon name="lucideBell" size="19" /></a>
            <app-avatar [name]="profile()?.name || '?'" [id]="7" [size]="34" />
          </div>
          <nav class="hidden gap-1 overflow-x-auto border-t border-ink-line px-3 md:flex" aria-label="Main">
            @for (n of nav; track n.path) {
              <a [routerLink]="n.path" routerLinkActive="!text-white !border-[#4c9aff]" class="flex h-12 items-center gap-2 border-b-2 border-transparent px-3 text-sm font-semibold whitespace-nowrap text-subtle hover:text-white">
                <ng-icon [name]="n.icon" size="17" />{{ n.label }}
              </a>
            }
          </nav>
        </header>

        <main id="main" class="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-5 px-4 pt-5 pb-28 sm:px-6 md:pb-10 lg:gap-6 lg:px-8 lg:pt-7">
          <router-outlet />
        </main>

        <!-- Phone bottom bar -->
        <nav class="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
          @for (n of bottomNav; track n.path) {
            <a [routerLink]="n.path" routerLinkActive #rla="routerLinkActive" class="flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold" [class]="rla.isActive ? 'text-primary' : 'text-muted'">
              <span class="flex h-7 w-12 items-center justify-center rounded-full" [class.bg-primary-soft]="rla.isActive"><ng-icon [name]="n.icon" size="19" /></span>
              {{ n.label }}
            </a>
          }
        </nav>
      </div>
    </div>

    <!-- Phone menu sheet -->
    @if (menuOpen()) {
      <div class="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
        <button type="button" class="absolute inset-0 bg-ink/50" (click)="menuOpen.set(false)" aria-label="Close menu"></button>
        <aside class="relative flex h-full w-72 max-w-[85vw] flex-col bg-ink text-white shadow-2xl">
          <ng-container [ngTemplateOutlet]="sideNav" />
        </aside>
      </div>
    }

    <ng-template #logo>
      <span class="flex size-9 items-center justify-center rounded-[10px] bg-primary shadow-[0_4px_14px_rgba(0,101,255,0.45)]">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.5 4 5.5v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10v-6l-8-3Z" fill="#fff" fill-opacity=".18" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/><path d="m8.5 12 2.5 2.5 4.5-5" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </span>
      <span class="flex flex-col leading-tight">
        <span class="text-[15px] font-bold tracking-tight">BGV Client</span>
        <span class="text-[11px] text-subtle">Background verification</span>
      </span>
    </ng-template>

    <ng-template #sideNav>
      <div class="flex h-[68px] items-center gap-2.5 px-5">
        <ng-container [ngTemplateOutlet]="logo" />
      </div>
      @if (profile()?.company) {
        <div class="mx-4 mb-2 flex items-center gap-2.5 rounded-xl bg-ink-2 px-3 py-2.5">
          <span class="tile size-8 rounded-lg bg-[#1d3a6b]"><ng-icon name="lucideBuilding2" size="16" class="text-[#4c9aff]" /></span>
          <span class="min-w-0 flex-1 truncate text-[13px] font-semibold">{{ profile()?.company }}</span>
        </div>
      }
      <nav class="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-3" aria-label="Main">
        <span class="px-3 pb-1 text-[10px] font-bold tracking-[0.12em] text-[#6b7fa3] uppercase">Menu</span>
        @for (n of nav; track n.path) {
          <a [routerLink]="n.path" routerLinkActive #rla="routerLinkActive" (click)="menuOpen.set(false)"
            class="flex h-11 items-center gap-3 rounded-[10px] px-3 text-sm font-semibold transition-colors"
            [class]="rla.isActive ? 'bg-primary text-white shadow-[0_6px_16px_rgba(0,101,255,0.35)]' : 'text-[#b3bfd6] hover:bg-ink-2 hover:text-white'">
            <ng-icon [name]="n.icon" size="18" />{{ n.label }}
          </a>
        }
      </nav>
      <div class="m-4 flex flex-col gap-3 rounded-2xl bg-ink-2 p-4">
        <span class="flex items-center gap-2 text-[13px] font-semibold"><ng-icon name="lucideCircleHelp" size="17" class="text-[#4c9aff]" />Need help?</span>
        <span class="text-xs leading-5 text-subtle">Questions about a check? Your account manager can help.</span>
        @if (demo) {
          <button type="button" class="flex items-center gap-1.5 self-start text-xs font-semibold text-[#4c9aff] hover:text-white" (click)="resetDemo()"><ng-icon name="lucideRefreshCw" size="13" />Reset demo data</button>
        }
      </div>
      <div class="flex items-center gap-3 border-t border-ink-line px-4 py-4">
        <app-avatar [name]="profile()?.name || '?'" [id]="7" [size]="36" />
        <span class="flex min-w-0 flex-1 flex-col leading-tight">
          <span class="truncate text-sm font-semibold">{{ profile()?.name }}</span>
          <span class="truncate text-xs text-subtle">{{ profile()?.email }}</span>
        </span>
        <button type="button" class="flex size-9 items-center justify-center rounded-lg text-subtle hover:bg-ink-2 hover:text-white" (click)="auth.logout()" aria-label="Sign out" title="Sign out">
          <ng-icon name="lucideLogOut" size="18" />
        </button>
      </div>
    </ng-template>
  `,
})
export class Shell {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly profile = computed(() => this.auth.profile());
  protected readonly nav = NAV;
  protected readonly bottomNav = NAV.filter(n => n.bottom);
  protected readonly menuOpen = signal(false);
  protected readonly envBadge = envLabel();
  protected readonly demo = environment.demo;

  protected resetDemo(): void {
    resetDemo();
    location.reload();
  }

  constructor() {
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(() => this.menuOpen.set(false));
  }

  protected search(e: Event, q: string): void {
    e.preventDefault();
    this.router.navigate(['/employees'], { queryParams: { search: q.trim() || null } });
  }
}

function envLabel(): string | null {
  if (environment.demo) return 'Demo';
  return environment.envName === 'prod' ? null : environment.envName;
}
