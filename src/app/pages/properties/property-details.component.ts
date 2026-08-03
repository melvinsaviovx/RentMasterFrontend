import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PropertyService } from '../../core/services/property.service';
import { ApplicationService } from '../../core/services/application.service';
import { AuthService } from '../../core/services/auth.service';
import { ChatService } from '../../core/services/chat.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { PropertyStatus, PublicPropertyDetailsDto } from '../../models/api.models';
import { propertyStatusLabel, statusClass } from '../../shared/status-labels';
import { PropertyPhotoComponent } from '../../shared/property-photo.component';

@Component({
  selector: 'app-property-details',
  standalone: true,
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink, PropertyPhotoComponent],
  template: `
    <a class="back-link" routerLink="/properties/search">← Back to search</a>
    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading property…</p></div>
    } @else if (property(); as item) {
      <header class="property-detail-hero">
        <div class="detail-cover"><span [class]="statusBadgeClass(item.status)">{{ statusLabel(item.status) }}</span>@if(item.photos.length){<app-property-photo class="property-photo" [propertyId]="item.id" [photoId]="item.photos[0].id" [alt]="item.title" />}@else{<b aria-hidden="true">No photo available</b>}</div>
        <div class="detail-copy">
          <span class="eyebrow">{{ item.bedrooms }} BHK rental home</span>
          <h1>{{ item.title }}</h1>
          <p>{{ item.locality }}, {{ item.city }}, {{ item.state }} {{ item.postalCode }}</p>
          <div class="detail-price">{{ item.monthlyRent | currency:'INR':'symbol':'1.0-0' }}<small> per month</small></div>
          <div class="property-features large"><span>{{ item.bedrooms }} {{ item.bedrooms === 1 ? 'bedroom' : 'bedrooms' }}</span><span>{{ item.bathrooms }} {{ item.bathrooms === 1 ? 'bathroom' : 'bathrooms' }}</span><span>{{ item.securityDeposit | currency:'INR':'symbol':'1.0-0' }} deposit</span></div>
          @if (auth.hasAnyRole(['Tenant'])) {
            <div class="inline-actions">
              <button class="button secondary" type="button" [disabled]="openingChat()" (click)="messageOwner()">
                {{ openingChat() ? 'Opening…' : 'Message owner' }}
              </button>
              <a class="button ghost" [routerLink]="['/reputation']" [queryParams]="{ code: item.ownerProfileCode }">Owner reputation</a>
            </div>
          }
        </div>
      </header>

      @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
      @if (success()) { <div class="alert success" role="status">{{ success() }}</div> }

      @if (item.photos.length > 1) {
        <section class="property-gallery" aria-label="Property photos">
          @for (photo of item.photos; track photo.id) { <app-property-photo [propertyId]="item.id" [photoId]="photo.id" [alt]="item.title + ' photo'" /> }
        </section>
      }

      <section class="detail-grid">
        <article class="panel">
          <span class="eyebrow">Property information</span><h2>About this home</h2>
          <div class="info-list"><div><span>Locality</span><strong>{{ item.locality }}</strong></div><div><span>City</span><strong>{{ item.city }}</strong></div><div><span>State</span><strong>{{ item.state }}</strong></div><div><span>Postal code</span><strong>{{ item.postalCode }}</strong></div></div>
          <div class="privacy-note"><strong>Street address kept private</strong><p>The precise address is shared only when the rental process reaches an appropriate stage.</p></div>
          <a class="profile-lookup-link" [routerLink]="['/reputation']" [queryParams]="{ code: item.ownerProfileCode }">View owner reputation: {{ item.ownerProfileCode }} →</a>
        </article>

        @if (auth.hasAnyRole(['Tenant'])) {
          <article class="panel apply-panel">
            <span class="eyebrow">Rental application</span><h2>Request this home</h2>
            @if (item.hasActiveApplication) {
              <div class="notice-card success-notice"><div class="notice-icon">✓</div><div><strong>Application already active</strong><p>Continue the discussion in Messages and view the latest decision in My Applications.</p></div></div>
              <div class="inline-actions"><a class="button secondary" routerLink="/applications">View application</a><button class="button ghost" type="button" (click)="messageOwner()">Open messages</button></div>
            } @else if (item.status === PropertyStatus.Published) {
              <form [formGroup]="form" (ngSubmit)="apply()">
                <div class="form-grid two">
                  <label class="field">
                    <span>Preferred move-in date</span>
                    <input type="date" formControlName="expectedMoveInDate" [min]="today">
                    @if (form.controls.expectedMoveInDate.touched && form.controls.expectedMoveInDate.invalid) { <small class="field-error">Choose today or a future date.</small> }
                  </label>
                  <label class="field">
                    <span>Preferred lease end (optional)</span>
                    <input type="date" formControlName="expectedMoveOutDate" [min]="minimumMoveOutDate()">
                    <small class="form-hint">This is a planning preference and does not automatically end a tenancy.</small>
                  </label>
                </div>
                <label class="field"><span>Number of occupants</span><input type="number" min="1" max="30" formControlName="occupantCount"></label>
                <label class="field"><span>Message to owner</span><textarea rows="5" maxlength="1000" formControlName="message" placeholder="Briefly introduce yourself, the occupants and your expected move-in plan."></textarea><small class="form-hint">{{ form.controls.message.value.length }}/1000 characters</small></label>
                <button class="button primary wide" type="submit" [disabled]="submitting()">{{ submitting() ? 'Submitting…' : 'Submit application' }}</button>
                <small class="form-hint">A verified identity is required before an application can be submitted.</small>
              </form>
            } @else {
              <div class="notice-card warning-notice"><div class="notice-icon">i</div><div><strong>This property is not accepting new applications</strong><p>The listing is currently {{ statusLabel(item.status).toLowerCase() }}. You can still open an existing conversation linked to your account.</p></div></div>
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
  readonly PropertyStatus = PropertyStatus;
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly properties = inject(PropertyService);
  private readonly applications = inject(ApplicationService);
  private readonly chat = inject(ChatService);
  private readonly errors = inject(ErrorMessageService);
  private readonly fb = inject(FormBuilder);
  private readonly propertyId = this.route.snapshot.paramMap.get('id') ?? '';

  readonly property = signal<PublicPropertyDetailsDto | null>(null);
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly openingChat = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly today = this.localDateString(new Date());
  readonly form = this.fb.nonNullable.group({
    expectedMoveInDate: [this.today, Validators.required],
    expectedMoveOutDate: [''],
    occupantCount: [1, [Validators.required, Validators.min(1), Validators.max(30)]],
    message: ['', [Validators.required, Validators.maxLength(1000)]]
  });

  constructor() { this.load(); }

  statusLabel(status: PropertyStatus): string { return propertyStatusLabel[status]; }
  statusBadgeClass(status: PropertyStatus): string { return statusClass(propertyStatusLabel[status]); }


  minimumMoveOutDate(): string {
    const moveIn = this.form.controls.expectedMoveInDate.value || this.today;
    const date = new Date(`${moveIn}T00:00:00`);
    date.setDate(date.getDate() + 1);
    return this.localDateString(date);
  }

  messageOwner(): void {
    this.openingChat.set(true);
    this.error.set('');
    this.chat.openForProperty(this.propertyId).pipe(finalize(() => this.openingChat.set(false))).subscribe({
      next: (conversation) => void this.router.navigate(['/messages'], { queryParams: { conversation: conversation.id } }),
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  apply(): void {
    this.error.set('');
    this.success.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Complete all required application fields.');
      return;
    }

    const value = this.form.getRawValue();
    if (!value.message.trim()) {
      this.error.set('Enter a short introduction for the owner.');
      return;
    }
    if (this.property()?.status !== PropertyStatus.Published) {
      this.error.set('This property is not accepting new applications.');
      return;
    }
    if (value.expectedMoveInDate < this.today) {
      this.error.set('Preferred move-in date cannot be in the past.');
      return;
    }
    if (value.expectedMoveOutDate && value.expectedMoveOutDate <= value.expectedMoveInDate) {
      this.error.set('Planned lease end must be after the move-in date.');
      return;
    }

    this.submitting.set(true);
    this.applications.apply(this.propertyId, {
      ...value,
      message: value.message.trim(),
      expectedMoveOutDate: value.expectedMoveOutDate || null
    }).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: () => {
        this.success.set('Application submitted. Continue the discussion from Messages.');
        this.load();
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  private load(): void {
    this.properties.getDetails(this.propertyId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (property) => {
        this.error.set('');
        this.property.set(property);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  private localDateString(value: Date): string {
    const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}
