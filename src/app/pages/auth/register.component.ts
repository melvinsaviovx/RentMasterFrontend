import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ErrorMessageService } from '../../core/services/error-message.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <main class="auth-page">
      <section class="auth-panel auth-visual">
        <a class="auth-brand" routerLink="/auth/login" aria-label="Rent Master home"><img src="/assets/brand/rent-master-logo-lockup.png" alt="Rent Master — Manage. Secure. Grow."></a>
        <div class="auth-hero-copy">
          <span class="eyebrow">Start with the correct role</span>
          <h1>Create a secure rental profile.</h1>
          <p>Owners list homes. Tenants discover and apply. Both complete private identity verification.</p>
          <div class="role-note">
            <strong>Before you continue</strong>
            <span>Choose Owner or Tenant carefully. This Phase 1 backend creates one role-specific profile at registration.</span>
          </div>
        </div>
      </section>

      <section class="auth-panel auth-form-panel">
        <div class="auth-card register-card">
          <span class="eyebrow">Create account</span>
          <h2>Join Rent Master</h2>
          <p class="muted">Your KYC documents are submitted after registration, never during login.</p>

          @if (error()) {
            <div class="alert error" role="alert">{{ error() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <div class="role-picker">
              <label [class.selected]="form.controls.role.value === 'Owner'">
                <input type="radio" formControlName="role" value="Owner">
                <span class="role-icon">⌂</span><strong>Owner</strong><small>List and manage houses</small>
              </label>
              <label [class.selected]="form.controls.role.value === 'Tenant'">
                <input type="radio" formControlName="role" value="Tenant">
                <span class="role-icon">⌕</span><strong>Tenant</strong><small>Search and apply for houses</small>
              </label>
            </div>

            <label class="field">
              <span>Full name</span>
              <input formControlName="fullName" autocomplete="name" placeholder="Your full name">
              @if (form.controls.fullName.touched && form.controls.fullName.invalid) {
                <small class="field-error">Full name is required and must be at most 150 characters.</small>
              }
            </label>

            <div class="form-grid two">
              <label class="field">
                <span>Email address</span>
                <input type="email" formControlName="email" autocomplete="email" placeholder="you@example.com">
                @if (form.controls.email.touched && form.controls.email.invalid) {
                  <small class="field-error">Enter a valid email.</small>
                }
              </label>
              <label class="field">
                <span>Phone number</span>
                <input formControlName="phoneNumber" autocomplete="tel" placeholder="9876543210">
                @if (form.controls.phoneNumber.touched && form.controls.phoneNumber.invalid) {
                  <small class="field-error">Enter a valid phone number.</small>
                }
              </label>
            </div>

            <label class="field">
              <span>Password</span>
              <input type="password" formControlName="password" autocomplete="new-password" placeholder="Create a strong password">
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <small class="field-error">Use at least 10 characters with uppercase, lowercase, number and symbol.</small>
              }
            </label>

            <button class="button primary wide" type="submit" [disabled]="loading()">
              {{ loading() ? 'Creating account…' : 'Create account' }}
            </button>
          </form>

          <p class="auth-switch">Already registered? <a routerLink="/auth/login">Sign in</a></p>
        </div>
      </section>
    </main>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly errors = inject(ErrorMessageService);

  readonly loading = signal(false);
  readonly error = signal('');
  readonly form = this.fb.nonNullable.group({
    role: this.fb.nonNullable.control<'Owner' | 'Tenant'>('Tenant'),
    fullName: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email]],
    phoneNumber: ['', [Validators.required, Validators.pattern(/^[+0-9][0-9\s-]{7,19}$/)]],
    password: ['', [Validators.required, Validators.minLength(10), Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,}$/)]]
  });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.auth.register(this.form.getRawValue()).pipe(
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: () => void this.router.navigate(['/dashboard']),
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }
}
