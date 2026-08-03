import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { AppIconComponent } from '../../shared/app-icon.component';

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  return password && confirmPassword && password !== confirmPassword ? { passwordsMismatch: true } : null;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AppIconComponent],
  template: `
    <main class="auth-page">
      <section class="auth-panel auth-visual">
        <a class="auth-brand" routerLink="/auth/login" aria-label="Rent Master home">
          <span class="auth-brand-mark"><img src="/assets/brand/rent-master-icon.png" alt=""></span>
          <span class="auth-brand-copy"><strong>Rent Master</strong><small>Manage · Secure · Grow</small></span>
        </a>

        <div class="auth-hero-copy">
          <span class="eyebrow">Create your rental profile</span>
          <h1>Begin with the role that matches how you will use Rent Master.</h1>
          <p>Owners manage properties and applicants. Tenants discover homes and manage their applications and tenancies.</p>
          <div class="role-note">
            <strong>Your documents stay private</strong>
            <span>Identity documents are reviewed only by authorised Rent Master staff. Other users see only your verification status, never the document contents.</span>
          </div>
        </div>
      </section>

      <section class="auth-panel auth-form-panel">
        <div class="auth-card register-card">
          <span class="eyebrow">Create account</span>
          <h2>Join Rent Master</h2>
          <p class="muted">Choose your role and enter accurate account details.</p>

          @if (error()) {
            <div class="alert error" role="alert">{{ error() }}</div>
          }

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <fieldset class="role-picker-fieldset">
              <legend>How will you use Rent Master?</legend>
              <div class="role-picker">
                <label [class.selected]="form.controls.role.value === 'Owner'">
                  <input type="radio" formControlName="role" value="Owner">
                  <span class="role-icon" aria-hidden="true"><app-icon name="property" /></span>
                  <strong>Property owner</strong>
                  <small>List homes and manage applicants</small>
                </label>
                <label [class.selected]="form.controls.role.value === 'Tenant'">
                  <input type="radio" formControlName="role" value="Tenant">
                  <span class="role-icon" aria-hidden="true"><app-icon name="user" /></span>
                  <strong>Tenant</strong>
                  <small>Find homes and manage tenancies</small>
                </label>
              </div>
            </fieldset>

            <label class="field">
              <span>Full name</span>
              <input formControlName="fullName" autocomplete="name" placeholder="Enter your full name">
              @if (form.controls.fullName.touched && form.controls.fullName.invalid) {
                <small class="field-error">Enter your full name using 150 characters or fewer.</small>
              }
            </label>

            <div class="form-grid two">
              <label class="field">
                <span>Email address</span>
                <input type="email" formControlName="email" autocomplete="email" inputmode="email" placeholder="name@example.com">
                @if (form.controls.email.touched && form.controls.email.invalid) {
                  <small class="field-error">Enter a valid email address.</small>
                }
              </label>
              <label class="field">
                <span>Phone number</span>
                <input formControlName="phoneNumber" autocomplete="tel" inputmode="tel" placeholder="+91 98765 43210">
                @if (form.controls.phoneNumber.touched && form.controls.phoneNumber.invalid) {
                  <small class="field-error">Enter a valid 10-digit Indian mobile number.</small>
                }
              </label>
            </div>

            <div class="form-grid two">
              <label class="field">
                <span>Password</span>
                <span class="password-field">
                  <input [type]="showPassword() ? 'text' : 'password'" formControlName="password" autocomplete="new-password" placeholder="Create a strong password">
                  <button type="button" class="password-toggle" [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'" (click)="showPassword.set(!showPassword())">{{ showPassword() ? 'Hide' : 'Show' }}</button>
                </span>
              </label>
              <label class="field">
                <span>Confirm password</span>
                <input [type]="showPassword() ? 'text' : 'password'" formControlName="confirmPassword" autocomplete="new-password" placeholder="Re-enter your password">
              </label>
            </div>

            @if ((form.controls.password.touched || form.controls.confirmPassword.touched) && form.controls.password.invalid) {
              <small class="field-error password-guidance">Use at least 10 characters with uppercase, lowercase, a number and a symbol.</small>
            }
            @if ((form.controls.password.touched || form.controls.confirmPassword.touched) && form.hasError('passwordsMismatch')) {
              <small class="field-error password-guidance">The two passwords do not match.</small>
            }

            <button class="button primary wide" type="submit" [disabled]="loading()">
              {{ loading() ? 'Creating account…' : 'Create account' }}
            </button>
          </form>

          <p class="auth-switch">Already registered? <a routerLink="/auth/login">Sign in</a></p>
        <p class="auth-copyright">© 2026 AvioInfotech. All rights reserved.</p>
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
  readonly showPassword = signal(false);
  readonly form = this.fb.nonNullable.group({
    role: this.fb.nonNullable.control<'Owner' | 'Tenant'>('Tenant'),
    fullName: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email]],
    phoneNumber: ['', [Validators.required, Validators.pattern(/^(?:\+91[\s-]?)?[6-9](?:[\s-]?\d){9}$/)]],
    password: ['', [Validators.required, Validators.minLength(10), Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{10,}$/)]],
    confirmPassword: ['', Validators.required]
  }, { validators: passwordsMatch });

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    if (!raw.fullName.trim()) {
      this.error.set('Enter your full name.');
      this.form.controls.fullName.markAsTouched();
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.auth.register({
      role: raw.role,
      fullName: raw.fullName.trim(),
      email: raw.email.trim().toLowerCase(),
      phoneNumber: raw.phoneNumber.trim(),
      password: raw.password
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: () => void this.router.navigate(['/dashboard']),
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }
}
