import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';

import type { ApiError } from '@/core/api/api.types';
import { AuthService } from '@/core/auth/auth.service';
import { DEMO_USER } from '@/core/demo/demo-data';

import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, NgIcon],
  template: `
    <div class="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <!-- Brand panel -->
      <section class="relative hidden overflow-hidden bg-ink p-12 text-white lg:flex lg:flex-col">
        <svg class="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <circle cx="520" cy="90" r="220" fill="#12274a" />
          <circle cx="80" cy="720" r="260" fill="#12274a" />
          <circle cx="470" cy="640" r="120" fill="#0065ff" fill-opacity=".22" />
        </svg>
        <div class="relative flex items-center gap-3">
          <span class="flex size-11 items-center justify-center rounded-xl bg-primary shadow-[0_6px_20px_rgba(0,101,255,0.5)]">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 2.5 4 5.5v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10v-6l-8-3Z" fill="#fff" fill-opacity=".18" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/><path d="m8.5 12 2.5 2.5 4.5-5" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
          <span class="text-lg font-bold">BGV Client</span>
        </div>
        <div class="relative mt-auto flex max-w-md flex-col gap-5">
          <h1 class="text-4xl leading-tight font-bold tracking-tight">Every hire verified, in one place.</h1>
          <p class="text-[15px] leading-7 text-[#b3bfd6]">Add employees to a lot, send their invites, follow each check as it moves, and download the reports when they’re done.</p>
          <ul class="mt-2 flex flex-col gap-3 text-sm">
            @for (f of features; track f.text) {
              <li class="flex items-center gap-3"><span class="tile size-9 rounded-lg bg-ink-2"><ng-icon [name]="f.icon" size="17" class="text-[#4c9aff]" /></span>{{ f.text }}</li>
            }
          </ul>
        </div>
      </section>

      <!-- Form -->
      <section class="flex items-center justify-center px-5 py-12">
        <form class="flex w-full max-w-sm flex-col gap-5" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <div class="flex flex-col gap-2">
            <span class="tile mb-2 size-12 rounded-xl bg-primary-soft lg:hidden"><ng-icon name="lucideShieldCheck" size="24" class="text-primary" /></span>
            <h2 class="text-[26px] font-bold tracking-tight">Sign in</h2>
            <p class="text-sm text-muted">Use the email your account manager set up for you.</p>
          </div>

          @if (demo) {
            <p class="flex items-start gap-2.5 rounded-xl border border-[#cce0ff] bg-[#f5f9ff] px-3.5 py-3 text-[13px] leading-5 text-body">
              <ng-icon name="lucideSparkles" size="17" class="mt-0.5 shrink-0 text-primary" />
              <span><strong>Demo mode.</strong> The sign-in details are filled in for you; any email and password work. Everything you see is sample data.</span>
            </p>
          }

          @if (error()) {
            <p class="flex items-start gap-2 rounded-xl bg-[#ffebe6] px-3 py-2.5 text-sm text-[#bf2600]" role="alert"><ng-icon name="lucideTriangleAlert" size="17" class="mt-0.5 shrink-0" />{{ error() }}</p>
          }

          <label class="label">Email
            <span class="relative">
              <ng-icon name="lucideMail" size="17" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
              <input class="field h-11 ps-10" type="email" formControlName="email" autocomplete="email" placeholder="you@company.com" />
            </span>
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <span class="text-xs font-normal text-[#bf2600]">Enter a valid email.</span>
            }
          </label>

          <label class="label">Password
            <span class="relative">
              <ng-icon name="lucideLock" size="17" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
              <input class="field h-11 ps-10 pe-11" [type]="show() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" />
              <button type="button" class="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-canvas" (click)="show.set(!show())" [attr.aria-label]="show() ? 'Hide password' : 'Show password'">
                <ng-icon [name]="show() ? 'lucideEyeOff' : 'lucideEye'" size="17" />
              </button>
            </span>
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <span class="text-xs font-normal text-[#bf2600]">Enter your password.</span>
            }
          </label>

          <button class="btn btn-primary h-11" type="submit" [disabled]="busy()">
            @if (busy()) { <ng-icon name="lucideLoaderCircle" size="17" class="animate-spin" /> Signing in… } @else { Sign in }
          </button>
        </form>
      </section>
    </div>
  `,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly features = [
    { icon: 'lucideUserPlus', text: 'Add employees one by one or from a CSV' },
    { icon: 'lucideSend', text: 'Send and track candidate invites' },
    { icon: 'lucideShieldCheck', text: 'Follow all 8 check types live' },
    { icon: 'lucideDownload', text: 'Download lot and employee reports' },
  ];

  protected readonly demo = environment.demo;

  protected readonly form = new FormGroup({
    email: new FormControl(environment.demo ? DEMO_USER.email : '', { nonNullable: true, validators: [Validators.required, Validators.email] }),
    password: new FormControl(environment.demo ? 'demo1234' : '', { nonNullable: true, validators: [Validators.required] }),
  });
  protected readonly busy = signal(false);
  protected readonly show = signal(false);
  protected readonly error = signal<string | null>(null);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        const back = this.route.snapshot.queryParamMap.get('returnUrl');
        this.router.navigateByUrl(back && back.startsWith('/') && !back.startsWith('//') ? back : '/dashboard');
      },
      error: (e: ApiError) => {
        this.busy.set(false);
        this.error.set(e.status === 401 ? 'That email and password don’t match.' : e.message);
      },
    });
  }
}
