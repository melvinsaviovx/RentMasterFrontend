import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <main class="auth-page">
      <section class="auth-panel auth-visual">
        <a class="auth-brand" routerLink="/auth/login" aria-label="Rent Master home"><img src="/assets/brand/rent-master-logo-lockup.png" alt="Rent Master — Manage. Secure. Grow."></a>
        <div class="auth-hero-copy">
          <span class="eyebrow">Trusted rental relationships</span>
          <h1>Manage homes, applications and tenancies securely.</h1>
          <p>One portal for verified owners, tenants and platform moderators.</p>
          <div class="feature-list">
            <div><b>✓</b><span><strong>Private KYC</strong><small>Documents remain hidden from owners and tenants.</small></span></div>
            <div><b>✓</b><span><strong>Verified tenancy flow</strong><small>Applications, confirmation and closure in one place.</small></span></div>
            <div><b>✓</b><span><strong>Fair reputation</strong><small>Reviews unlock only after a tenancy ends.</small></span></div>
          </div>
        </div>
      </section>

      <section class="auth-panel auth-form-panel">
        <div class="auth-card">
          <span class="eyebrow">Welcome back</span>
          <h2>Sign in to Rent Master</h2>
          <p class="muted">Use the email and password registered with your account.</p>

          @if (error()) {
            <div class="alert error" role="alert">{{ error() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <label class="field">
              <span>Email address</span>
              <input type="email" formControlName="email" autocomplete="email" placeholder="you@example.com">
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <small class="field-error">Enter a valid email address.</small>
              }
            </label>

            <label class="field">
              <span>Password</span>
              <input type="password" formControlName="password" autocomplete="current-password" placeholder="Your password">
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <small class="field-error">Password is required.</small>
              }
            </label>

            <button class="button primary wide" type="submit" [disabled]="loading()">
              {{ loading() ? 'Signing in…' : 'Sign in' }}
            </button>
          </form>

          @if (!isProduction) {
            <section class="uat-account-panel" aria-label="Local UAT accounts">
              <strong>Local/UAT demo sign-in</strong>
              <div class="uat-account-grid">
                <button class="uat-account" type="button" (click)="useDemo('Admin')"><strong>Admin</strong><small>admin@rentmaster.local</small></button>
                <button class="uat-account" type="button" (click)="useDemo('Owner')"><strong>Owner</strong><small>owner@rentmaster.local</small></button>
                <button class="uat-account" type="button" (click)="useDemo('Tenant')"><strong>Tenant</strong><small>tenant@rentmaster.local</small></button>
              </div>
              <small class="form-hint">Click an account to fill its local seeded credentials.</small>
            </section>
          }

          <p class="auth-switch">New to Rent Master? <a routerLink="/auth/register">Create an account</a></p>
        </div>
      </section>
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent {
  readonly isProduction = environment.production;
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly errors = inject(ErrorMessageService);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });


  useDemo(role: 'Admin' | 'Owner' | 'Tenant'): void {
    const credentials = role === 'Admin'
      ? { email: 'admin@rentmaster.local', password: 'RentMasterAdmin@2026!' }
      : { email: `${role.toLowerCase()}@rentmaster.local`, password: 'RentMasterDemo@2026!' };
    this.form.setValue(credentials);
    this.error.set('');
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.auth.login(this.form.getRawValue()).pipe(
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: () => {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') || '/dashboard';
        void this.router.navigateByUrl(returnUrl);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }
}
