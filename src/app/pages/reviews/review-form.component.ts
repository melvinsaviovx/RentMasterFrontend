import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ReviewService } from '../../core/services/review.service';
import { AuthService } from '../../core/services/auth.service';
import { ErrorMessageService } from '../../core/services/error-message.service';

interface ReviewCategory { key: string; label: string; description: string; }

@Component({
  selector: 'app-review-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <a class="back-link" routerLink="/tenancies">← Back to tenancies</a>
    <header class="page-header">
      <div>
        <span class="eyebrow">Verified post-tenancy feedback</span>
        <h1>Write a fair review</h1>
        <p>Rate only your experience during this completed tenancy. Your review is published immediately and can be reported if the other person has a genuine concern.</p>
      </div>
    </header>

    <section class="notice-card info-notice">
      <div class="notice-icon" aria-hidden="true">i</div>
      <div><strong>Be specific, factual and respectful</strong><p>Do not include phone numbers, addresses, identity-document numbers, threats or discriminatory remarks.</p></div>
    </section>

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (success()) { <div class="alert success" role="status">{{ success() }}</div> }

    <form class="panel form-panel" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <div class="form-section">
        <div class="section-number">1</div>
        <div class="section-content">
          <h2>Overall experience</h2>
          <p class="muted">Choose the score that best represents the tenancy as a whole.</p>
          <div class="rating-row" role="radiogroup" aria-label="Overall rating">
            @for (score of scores; track score) {
              <label [class.selected]="form.controls.overallRating.value === score">
                <input type="radio" formControlName="overallRating" [value]="score">
                <span aria-hidden="true">★</span>
                <strong>{{ score }}</strong>
                <small>{{ ratingLabel(score) }}</small>
              </label>
            }
          </div>
          @if (form.controls.overallRating.touched && form.controls.overallRating.invalid) {
            <small class="field-error">Choose an overall rating.</small>
          }
        </div>
      </div>

      <div class="form-section">
        <div class="section-number">2</div>
        <div class="section-content">
          <h2>Category ratings</h2>
          <p class="muted">Rate each area separately so the result is balanced and useful.</p>
          <div class="category-list">
            @for (category of categories(); track category.key) {
              <div class="category-rating">
                <div><strong>{{ category.label }}</strong><small>{{ category.description }}</small></div>
                <select [formControlName]="category.key" [attr.aria-label]="category.label + ' rating'">
                  <option [ngValue]="0" disabled>Choose rating</option>
                  <option [ngValue]="1">1 — Poor</option>
                  <option [ngValue]="2">2 — Fair</option>
                  <option [ngValue]="3">3 — Good</option>
                  <option [ngValue]="4">4 — Very good</option>
                  <option [ngValue]="5">5 — Excellent</option>
                </select>
              </div>
            }
          </div>
        </div>
      </div>

      <div class="form-section">
        <div class="section-number">3</div>
        <div class="section-content">
          <h2>Written feedback</h2>
          <label class="field">
            <span>Public comment (optional)</span>
            <textarea rows="6" maxlength="1500" formControlName="comment" placeholder="Describe what went well and what could have been better."></textarea>
            <small class="form-hint">{{ form.controls.comment.value.length }}/1500 characters</small>
          </label>
        </div>
      </div>

      <div class="form-actions">
        <a class="button ghost" routerLink="/tenancies">Cancel</a>
        <button class="button primary" type="submit" [disabled]="submitting() || !!success()">{{ submitting() ? 'Submitting…' : 'Submit review' }}</button>
      </div>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReviewFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ReviewService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly errors = inject(ErrorMessageService);
  private readonly tenancyId = this.route.snapshot.paramMap.get('tenancyId') ?? '';

  readonly scores = [1, 2, 3, 4, 5];
  readonly submitting = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly ownerCategories: ReviewCategory[] = [
    { key: 'RentPayment', label: 'Rent payment', description: 'Timeliness and reliability of rent payments.' },
    { key: 'PropertyCare', label: 'Property care', description: 'Care taken with the home, fixtures and inventory.' },
    { key: 'NeighbourConduct', label: 'Community conduct', description: 'Respect for neighbours and agreed house rules.' },
    { key: 'Communication', label: 'Communication', description: 'Clarity and responsiveness during the tenancy.' }
  ];
  readonly tenantCategories: ReviewCategory[] = [
    { key: 'MaintenanceResponse', label: 'Maintenance response', description: 'Timeliness and quality of maintenance support.' },
    { key: 'Communication', label: 'Communication', description: 'Clarity and responsiveness during the tenancy.' },
    { key: 'PrivacyRespect', label: 'Privacy and notice', description: 'Respect for access notice and tenant privacy.' },
    { key: 'DepositFairness', label: 'Deposit handling', description: 'Clarity and fairness of the security-deposit process.' }
  ];
  readonly categories = computed(() => this.auth.hasAnyRole(['Owner']) ? this.ownerCategories : this.tenantCategories);

  readonly form = this.fb.nonNullable.group({
    overallRating: [0, [Validators.required, Validators.min(1), Validators.max(5)]],
    RentPayment: [0, [Validators.min(1), Validators.max(5)]],
    PropertyCare: [0, [Validators.min(1), Validators.max(5)]],
    NeighbourConduct: [0, [Validators.min(1), Validators.max(5)]],
    Communication: [0, [Validators.min(1), Validators.max(5)]],
    MaintenanceResponse: [0, [Validators.min(1), Validators.max(5)]],
    PrivacyRespect: [0, [Validators.min(1), Validators.max(5)]],
    DepositFairness: [0, [Validators.min(1), Validators.max(5)]],
    comment: ['', Validators.maxLength(1500)]
  });

  ratingLabel(score: number): string {
    return ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'][score - 1];
  }

  submit(): void {
    const raw = this.form.getRawValue();
    const categoryScores = Object.fromEntries(
      this.categories().map((category) => [category.key, Number(raw[category.key as keyof typeof raw])])
    );
    const categoriesValid = Object.values(categoryScores).every((score) => score >= 1 && score <= 5);

    if (this.form.invalid || !categoriesValid) {
      this.form.markAllAsTouched();
      this.error.set('Choose an overall rating and a rating for every category.');
      return;
    }

    this.submitting.set(true);
    this.error.set('');
    this.service.submit({
      tenancyId: this.tenancyId,
      overallRating: raw.overallRating,
      categoryScores,
      comment: raw.comment.trim() || null
    }).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: () => {
        this.success.set('Your review is now published.');
        setTimeout(() => void this.router.navigate(['/tenancies']), 1200);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }
}
