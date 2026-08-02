import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PropertyService } from '../../core/services/property.service';
import { ApplicationService } from '../../core/services/application.service';
import { AuthService } from '../../core/services/auth.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { PublicPropertyDetailsDto } from '../../models/api.models';

@Component({
  selector: 'app-property-details',
  standalone: true,
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink],
  template: `
    <a class="back-link" routerLink="/properties/search">← Back to search</a>
    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading property…</p></div>
    } @else if (property(); as item) {
      <header class="property-detail-hero">
        <div class="detail-cover"><span>Verified listing</span><b>⌂</b></div>
        <div class="detail-copy">
          <span class="eyebrow">{{ item.bedrooms }} BHK property</span>
          <h1>{{ item.title }}</h1>
          <p>{{ item.locality }}, {{ item.city }}, {{ item.state }} {{ item.postalCode }}</p>
          <div class="detail-price">{{ item.monthlyRent | currency:'INR':'symbol':'1.0-0' }}<small> per month</small></div>
          <div class="property-features large"><span>◫ {{ item.bedrooms }} bedrooms</span><span>◩ {{ item.bathrooms }} bathrooms</span><span>◆ {{ item.securityDeposit | currency:'INR':'symbol':'1.0-0' }} deposit</span></div>
        </div>
      </header>

      <section class="detail-grid">
        <article class="panel">
          <span class="eyebrow">Property information</span><h2>About this home</h2>
          <div class="info-list"><div><span>Locality</span><strong>{{ item.locality }}</strong></div><div><span>City</span><strong>{{ item.city }}</strong></div><div><span>State</span><strong>{{ item.state }}</strong></div><div><span>Postal code</span><strong>{{ item.postalCode }}</strong></div></div>
          <div class="privacy-note"><strong>Exact address protected</strong><p>The public API intentionally does not expose the street address.</p></div>
          <a class="profile-lookup-link" [routerLink]="['/reputation']" [queryParams]="{ code: item.ownerProfileCode }">View owner reputation: {{ item.ownerProfileCode }} →</a>
        </article>

        @if (auth.hasAnyRole(['Tenant'])) {
          <article class="panel apply-panel">
            <span class="eyebrow">Rental application</span><h2>Apply for this property</h2>
            @if (item.hasActiveApplication) {
              <div class="notice-card success-notice"><div class="notice-icon">✓</div><div><strong>Application already active</strong><p>View its current status from My Applications.</p></div></div>
              <a class="button secondary wide" routerLink="/applications">View my applications</a>
            } @else {
              @if (error()) { <div class="alert error">{{ error() }}</div> }
              @if (success()) { <div class="alert success">{{ success() }}</div> }
              <form [formGroup]="form" (ngSubmit)="apply()">
                <div class="form-grid two"><label class="field"><span>Move-in date</span><input type="date" formControlName="expectedMoveInDate"></label><label class="field"><span>Expected move-out</span><input type="date" formControlName="expectedMoveOutDate"></label></div>
                <label class="field"><span>Number of occupants</span><input type="number" min="1" max="30" formControlName="occupantCount"></label>
                <label class="field"><span>Message to owner</span><textarea rows="5" maxlength="1000" formControlName="message" placeholder="Introduce yourself and share relevant rental details."></textarea></label>
                <button class="button primary wide" type="submit" [disabled]="submitting()">{{ submitting() ? 'Submitting…' : 'Submit application' }}</button>
                <small class="form-hint">You must complete KYC before the backend accepts an application.</small>
              </form>
            }
          </article>
        }
      </section>
    } @else {
      <div class="alert error">{{ error() || 'Property not found.' }}</div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PropertyDetailsComponent {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly properties = inject(PropertyService);
  private readonly applications = inject(ApplicationService);
  private readonly errors = inject(ErrorMessageService);
  private readonly fb = inject(FormBuilder);
  private readonly propertyId = this.route.snapshot.paramMap.get('id') ?? '';

  readonly property = signal<PublicPropertyDetailsDto | null>(null);
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly form = this.fb.nonNullable.group({
    expectedMoveInDate: ['', Validators.required], expectedMoveOutDate: [''], occupantCount: [1, [Validators.required, Validators.min(1), Validators.max(30)]], message: ['', [Validators.required, Validators.maxLength(1000)]]
  });

  constructor() { this.load(); }

  apply(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); this.error.set('Complete all required application fields.'); return; }
    const value = this.form.getRawValue();
    this.submitting.set(true); this.error.set(''); this.success.set('');
    this.applications.apply(this.propertyId, { ...value, expectedMoveOutDate: value.expectedMoveOutDate || null }).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: () => { this.success.set('Application submitted successfully.'); this.load(); },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  private load(): void {
    this.properties.getDetails(this.propertyId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (property) => this.property.set(property), error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }
}
