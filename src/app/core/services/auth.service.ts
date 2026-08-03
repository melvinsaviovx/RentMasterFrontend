import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, finalize, Observable, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AppRole, AuthResponse, LoginRequest, RegisterRequest } from '../../models/api.models';

const SESSION_KEY = 'rentMaster.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly sessionSignal = signal<AuthResponse | null>(this.readStoredSession());
  private refreshRequest$: Observable<AuthResponse> | null = null;

  readonly session = this.sessionSignal.asReadonly();
  readonly isAuthenticated = computed(() => {
    const session = this.sessionSignal();
    return !!session && new Date(session.refreshTokenExpiresAtUtc).getTime() > Date.now();
  });
  readonly roles = computed(() => this.sessionSignal()?.roles ?? []);
  readonly primaryRole = computed<AppRole | null>(() => this.roles()[0] ?? null);
  readonly profileCode = computed(() => this.sessionSignal()?.publicProfileCode ?? '');
  readonly email = computed(() => this.sessionSignal()?.email ?? '');
  readonly userId = computed(() => this.sessionSignal()?.userId ?? '');

  login(request: LoginRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${environment.apiBaseUrl}/auth/login`, request).pipe(
      tap((session) => this.storeSession(session))
    );
  }

  register(request: RegisterRequest): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${environment.apiBaseUrl}/auth/register`, request).pipe(
      tap((session) => this.storeSession(session))
    );
  }

  refreshSession(): Observable<AuthResponse> {
    if (this.refreshRequest$) {
      return this.refreshRequest$;
    }

    const refreshToken = this.sessionSignal()?.refreshToken;
    if (!refreshToken) {
      return throwError(() => new Error('Your sign-in has expired. Please sign in again.'));
    }

    this.refreshRequest$ = this.http
      .post<AuthResponse>(`${environment.apiBaseUrl}/auth/refresh`, { refreshToken })
      .pipe(
        tap((session) => this.storeSession(session)),
        catchError((error: unknown) => {
          this.finishLogout();
          return throwError(() => error);
        }),
        finalize(() => (this.refreshRequest$ = null)),
        shareReplay({ bufferSize: 1, refCount: false })
      );

    return this.refreshRequest$;
  }

  logout(): void {
    const refreshToken = this.sessionSignal()?.refreshToken;
    if (!refreshToken) {
      this.finishLogout();
      return;
    }

    this.http.post<void>(`${environment.apiBaseUrl}/auth/logout`, { refreshToken }).pipe(
      finalize(() => this.finishLogout())
    ).subscribe({ error: () => undefined });
  }

  hasAnyRole(allowedRoles: AppRole[]): boolean {
    return this.roles().some((role) => allowedRoles.includes(role));
  }

  getAccessToken(): string | null {
    return this.sessionSignal()?.accessToken ?? null;
  }

  private storeSession(session: AuthResponse): void {
    this.sessionSignal.set(session);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    localStorage.removeItem(SESSION_KEY);
  }

  private clearSession(): void {
    this.sessionSignal.set(null);
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
  }

  private finishLogout(): void {
    this.clearSession();
    void this.router.navigate(['/auth/login']);
  }

  private readStoredSession(): AuthResponse | null {
    try {
      // Sessions intentionally last only for the current browser tab/window.
      // Remove any token left by older builds that used persistent local storage.
      localStorage.removeItem(SESSION_KEY);
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;

      const session = JSON.parse(raw) as AuthResponse;
      const refreshExpiry = new Date(session.refreshTokenExpiresAtUtc).getTime();
      if (!session.accessToken || !session.refreshToken || !Number.isFinite(refreshExpiry) || refreshExpiry <= Date.now()) {
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      return session;
    } catch {
      sessionStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
  }
}
