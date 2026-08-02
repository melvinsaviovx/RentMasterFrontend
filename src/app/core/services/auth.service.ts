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
      return throwError(() => new Error('No refresh token is available.'));
    }

    this.refreshRequest$ = this.http
      .post<AuthResponse>(`${environment.apiBaseUrl}/auth/refresh`, { refreshToken })
      .pipe(
        tap((session) => this.storeSession(session)),
        catchError((error: unknown) => {
          this.clearSession();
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
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  private clearSession(): void {
    this.sessionSignal.set(null);
    localStorage.removeItem(SESSION_KEY);
  }

  private finishLogout(): void {
    this.clearSession();
    void this.router.navigate(['/auth/login']);
  }

  private readStoredSession(): AuthResponse | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) {
        return null;
      }
      const session = JSON.parse(raw) as AuthResponse;
      if (!session.refreshToken || new Date(session.refreshTokenExpiresAtUtc).getTime() <= Date.now()) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return session;
    } catch {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
  }
}
