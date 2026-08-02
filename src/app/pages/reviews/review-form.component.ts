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
    <header class="page-header"><div><span class="eyebrow">Post-tenancy feedback</span><h1>Write a review</h1><p>Your review will be submitted for moderation before publication.</p></div></header>
    <section class="notice-card info-notice"><div class="notice-icon">i</div><div><strong>Keep it fair and factual</strong><p>Do not include phone numbers, addresses, document numbers, threats or discriminatory content.</p></div></section>
    @if (error()) { <div class="alert error">{{ error() }}</div> }
    @if (success()) { <div class="alert success">{{ success() }}</div> }
    <form class="panel form-panel" [formGroup]="form" (ngSubmit)="submit()">
      <div class="form-section"><div class="section-number">1</div><div class="section-content"><h2>Overall experience</h2><p class="muted">Choose a score from 1 (poor) to 5 (excellent).</p><div class="rating-row">@for (score of scores; track score) { <label [class.selected]="form.controls.overallRating.value === score"><input type="radio" formControlName="overallRating" [value]="score"><span>★</span><strong>{{ score }}</strong></label> }</div></div></div>
      <div class="form-section"><div class="section-number">2</div><div class="section-content"><h2>Category ratings</h2><div class="category-list">@for (category of categories(); track category.key) { <div class="category-rating"><div><strong>{{ category.label }}</strong><small>{{ category.description }}</small></div><select [formControlName]="category.key"><option [ngValue]="1">1 - Poor</option><option [ngValue]="2">2 - Fair</option><option [ngValue]="3">3 - Good</option><option [ngValue]="4">4 - Very good</option><option [ngValue]="5">5 - Excellent</option></select></div> }</div></div></div>
      <div class="form-section"><div class="section-number">3</div><div class="section-content"><h2>Comments</h2><label class="field"><span>Optional public comment</span><textarea rows="6" maxlength="1500" formControlName="comment" placeholder="Share specific, respectful feedback."></textarea><small class="form-hint">Maximum 1,500 characters.</small></label></div></div>
      <div class="form-actions"><a class="button ghost" routerLink="/tenancies">Cancel</a><button class="button primary" type="submit" [disabled]="submitting() || !!success()">{{ submitting() ? 'Submitting…' : 'Submit for moderation' }}</button></div>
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
    { key: 'PropertyCare', label: 'Property care', description: 'Care taken with the house and fixtures.' },
    { key: 'NeighbourConduct', label: 'Neighbour conduct', description: 'Respect for neighbours and community rules.' },
    { key: 'Communication', label: 'Communication', description: 'Clarity and responsiveness during the tenancy.' }
  ];
  readonly tenantCategories: ReviewCategory[] = [
    { key: 'MaintenanceResponse', label: 'Maintenance response', description: 'Timeliness and quality of repairs.' },
    { key: 'Communication', label: 'Communication', description: 'Clarity and responsiveness during the tenancy.' },
    { key: 'PrivacyRespect', label: 'Privacy respect', description: 'Respect for notice, access and tenant privacy.' },
    { key: 'DepositFairness', label: 'Deposit fairness', description: 'Fair handling of the security deposit.' }
  ];
  readonly categories = computed(() => this.auth.hasAnyRole(['Owner']) ? this.ownerCategories : this.tenantCategories);

  readonly form = this.fb.nonNullable.group({
    overallRating: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    RentPayment: [5], PropertyCare: [5], NeighbourConduct: [5], Communication: [5], MaintenanceResponse: [5], PrivacyRespect: [5], DepositFairness: [5], comment: ['', Validators.maxLength(1500)]
  });

  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); this.error.set('Complete all required ratings.'); return; }
    const raw = this.form.getRawValue();
    const categoryScores = Object.fromEntries(this.categories().map((category) => [category.key, raw[category.key as keyof typeof raw] as number]));
    this.submitting.set(true); this.error.set('');
    this.service.submit({ tenancyId: this.tenancyId, overallRating: raw.overallRating, categoryScores, comment: raw.comment.trim() || null }).pipe(finalize(() => this.submitting.set(false))).subscribe({
      next: () => { this.success.set('Review submitted. It will appear after moderator approval.'); setTimeout(() => void this.router.navigate(['/tenancies']), 1200); },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }
}
