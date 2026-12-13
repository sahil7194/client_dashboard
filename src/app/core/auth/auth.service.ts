import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, map, type Observable, of, tap } from 'rxjs';

import { ApiService } from '@/core/api/api.service';
import { initials } from '@/core/models';
import type { AuthUser, LoginRequest, LoginResponse, ResetPasswordRequest } from './auth.types';

const TOKEN_KEY = 'bgv.client.access_token';
const EXPIRES_KEY = 'bgv.client.expires_at';

/** Holds the session (token + signed-in user) and wraps the `/auth/*` endpoints. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);

  private readonly _token = signal<string | null>(readStoredToken());
  private readonly _user = signal<AuthUser | null>(null);

  readonly token = this._token.asReadonly();
  readonly user = this._user.asReadonly();
  readonly isAuthenticated = computed(() => !!this._token());

  /** Name and initials for the top bar. */
  readonly profile = computed(() => {
    const u = this._user();
    if (!u) return null;
    const name = [u.first_name, u.last_name].filter(Boolean).join(' ');
    return { name, initials: initials(name), email: u.email, company: u.company?.name ?? null };
  });

  /** The client company to narrow every list to, once `/auth/me` returns one. */
  readonly companyId = computed(() => this._user()?.company?.id ?? null);

  login(body: LoginRequest): Observable<AuthUser> {
    return this.api.post<LoginResponse>('auth/login', body).pipe(
      tap(res => {
        this.storeToken(res.access_token, res.expires_in);
        this._user.set(res.user);
      }),
      map(res => res.user),
    );
  }

  /** Loads the signed-in user from the token (e.g. after a page refresh). */
  loadMe(): Observable<AuthUser> {
    return this.api.get<AuthUser>('auth/me').pipe(tap(user => this._user.set(user)));
  }

  /**
   * For the route guard: true when there is a valid token and the user is loaded.
   * A token the server rejects ends the session.
   */
  ensureSession(): Observable<boolean> {
    if (!this._token()) return of(false);
    if (this._user()) return of(true);
    return this.loadMe().pipe(
      map(() => true),
      catchError(() => {
        this.clearSession();
        return of(false);
      }),
    );
  }

  forgotPassword(email: string): Observable<string> {
    return this.api.postWithMessage<void>('auth/forgot-password', { email }).pipe(map(res => res.message));
  }

  resetPassword(body: ResetPasswordRequest): Observable<string> {
    return this.api.postWithMessage<void>('auth/reset-password', body).pipe(map(res => res.message));
  }

  /** The API has no logout endpoint: drop the token and go to sign in. */
  logout(): void {
    this.clearSession();
    this.router.navigateByUrl('/login');
  }

  clearSession(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXPIRES_KEY);
    this._token.set(null);
    this._user.set(null);
  }

  private storeToken(token: string, expiresIn: number): void {
    localStorage.setItem(TOKEN_KEY, token);
    if (expiresIn > 0) localStorage.setItem(EXPIRES_KEY, String(Date.now() + expiresIn * 1000));
    else localStorage.removeItem(EXPIRES_KEY);
    this._token.set(token);
  }
}

/** Stored token, unless it has expired. */
function readStoredToken(): string | null {
  const token = localStorage.getItem(TOKEN_KEY);
  const expiresAt = Number(localStorage.getItem(EXPIRES_KEY));
  if (token && expiresAt && Date.now() >= expiresAt) {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXPIRES_KEY);
    return null;
  }
  return token;
}
