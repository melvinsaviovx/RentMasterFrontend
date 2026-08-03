import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ErrorMessageService } from '../../core/services/error-message.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <main class="auth-page">
      <section class="auth-panel auth-visual">
        <a class="auth-brand" routerLink="/auth/login" aria-label="Rent Master home">
          <span class="auth-brand-mark"><img src="/assets/brand/rent-master-icon.png" alt=""></span>
          <span class="auth-brand-copy"><strong>Rent Master</strong><small>Manage · Secure · Grow</small></span>
        </a>

        <div class="auth-hero-copy">
          <span class="eyebrow">A clearer rental experience</span>
          <h1>Manage every rental relationship from one trusted workspace.</h1>
          <p>Discover homes, review applications, keep conversations organised and maintain a reliable tenancy history.</p>

          <div class="feature-list">
            <div><b aria-hidden="true">01</b><span><strong>Verified profiles</strong><small>Identity documents remain private while verification status stays visible.</small></span></div>
            <div><b aria-hidden="true">02</b><span><strong>Contextual messages</strong><small>Every conversation stays connected to the relevant property and tenancy.</small></span></div>
            <div><b aria-hidden="true">03</b><span><strong>Fair rental history</strong><small>Reviews are linked to completed tenancies and moderated before publication.</small></span></div>
          </div>
        </div>
      </section>

      <section class="auth-panel auth-form-panel">
        <div class="auth-card">
          <span class="eyebrow">Welcome back</span>
          <h2>Sign in to your account</h2>
          <p class="muted">Enter the email address and password used when you registered.</p>

          @if (error()) {
            <div class="alert error" role="alert">{{ error() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <label class="field">
              <span>Email address</span>
              <input
                type="email"
                formControlName="email"
                autocomplete="email"
                inputmode="email"
                placeholder="name@example.com">
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <small class="field-error">Enter a valid email address.</small>
              }
            </label>

            <label class="field">
              <span>Password</span>
              <span class="password-field">
                <input
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="Enter your password">
                <button
                  type="button"
                  class="password-toggle"
                  [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                  (click)="showPassword.set(!showPassword())">
                  {{ showPassword() ? 'Hide' : 'Show' }}
                </button>
              </span>
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <small class="field-error">Password is required.</small>
              }
            </label>

            <button class="button primary wide" type="submit" [disabled]="loading()">
              {{ loading() ? 'Signing in…' : 'Sign in' }}
            </button>
          </form>

          <p class="auth-switch">New to Rent Master? <a routerLink="/auth/register">Create an account</a></p>
        <p class="auth-copyright">© 2026 AvioInfotech. All rights reserved.</p>
        </div>
      </section>
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly errors = inject(ErrorMessageService);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly showPassword = signal(false);
  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required]
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    this.loading.set(true);
    this.error.set('');
    this.auth.login({ email: raw.email.trim().toLowerCase(), password: raw.password }).pipe(
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: () => {
        const requestedReturnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const returnUrl = requestedReturnUrl?.startsWith('/') && !requestedReturnUrl.startsWith('//')
          ? requestedReturnUrl
          : '/dashboard';
        void this.router.navigateByUrl(returnUrl);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }
}
