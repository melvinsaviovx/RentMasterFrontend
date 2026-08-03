import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { ReviewService } from '../../core/services/review.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { DisputedReviewDto, ReviewDirection } from '../../models/api.models';
import { ActionDialogComponent } from '../../shared/action-dialog.component';
import { RatingStarsComponent } from '../../shared/rating-stars.component';

interface PendingDecision {
  review: DisputedReviewDto;
  republish: boolean;
}

@Component({
  selector: 'app-admin-reviews',
  standalone: true,
  imports: [DatePipe, ActionDialogComponent, RatingStarsComponent],
  template: `
    <header class="page-header">
      <div>
        <span class="eyebrow">Reported rental feedback</span>
        <h1>Review concerns</h1>
        <p>New reviews are published automatically after a completed tenancy. A reported review stays published until an authorised reviewer decides to keep or remove it.</p>
      </div>
      <span class="badge" [class.warning]="disputedTotal() > 0" [class.success]="disputedTotal() === 0">
        {{ disputedTotal() }} {{ disputedTotal() === 1 ? 'open concern' : 'open concerns' }}
      </span>
    </header>

    <section class="review-policy panel">
      <div>
        <span class="review-policy-number">1</span>
        <div><strong>Read both sides</strong><small>Compare the review, category scores and the concern raised.</small></div>
      </div>
      <div>
        <span class="review-policy-number">2</span>
        <div><strong>Check fairness and privacy</strong><small>Look for false claims, abuse, threats or personal information.</small></div>
      </div>
      <div>
        <span class="review-policy-number">3</span>
        <div><strong>Record a clear decision</strong><small>Keep fair feedback or remove it with a meaningful explanation.</small></div>
      </div>
    </section>

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (success()) { <div class="alert success" role="status">{{ success() }}</div> }

    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading reported reviews…</p></div>
    } @else if (disputedReviews().length === 0) {
      <section class="empty-state compact-empty-state">
        <span aria-hidden="true">✓</span>
        <h2>No reviews need attention</h2>
        <p>Reported reviews will appear here for a fair decision.</p>
      </section>
    } @else {
      <section class="review-grid admin-review-grid">
        @for (review of disputedReviews(); track review.disputeId) {
          <article class="panel public-review moderator-review-card dispute-review-card">
            <div class="review-heading">
              <div>
                <span class="eyebrow">{{ direction(review.direction) }}</span>
                <div class="review-rating-line">
                  <app-rating-stars [rating]="review.overallRating" [compact]="true" />
                  <strong>{{ review.overallRating }}/5</strong>
                </div>
              </div>
              <time [attr.datetime]="review.raisedAtUtc">Reported {{ review.raisedAtUtc | date:'medium' }}</time>
            </div>

            <div class="dispute-reason-panel">
              <span>Concern raised by the reviewed person</span>
              <p>{{ review.disputeReason }}</p>
            </div>

            @if (review.comment) { <blockquote>{{ review.comment }}</blockquote> }
            @else { <p class="muted">The original review contains category ratings without a written comment.</p> }

            <div class="score-grid">
              @for (score of review.scores; track score.category) {
                <div><span>{{ formatCategory(score.category) }}</span><strong>{{ score.score }}/5</strong></div>
              }
            </div>

            <details class="moderation-metadata">
              <summary>Reference details</summary>
              <div><span>Tenancy reference</span><strong>{{ review.tenancyId }}</strong></div>
              <div><span>Review reference</span><strong>{{ review.reviewId }}</strong></div>
            </details>

            <div class="card-actions">
              <button class="button danger" type="button" [disabled]="decisionLoading()" (click)="openDecision(review, false)">Remove review</button>
              <button class="button primary" type="button" [disabled]="decisionLoading()" (click)="openDecision(review, true)">Keep review</button>
            </div>
          </article>
        }
      </section>
    }

    <app-action-dialog
      [open]="!!pendingDecision()"
      eyebrow="Review concern"
      [title]="pendingDecision()?.republish ? 'Keep this review?' : 'Remove this review?'"
      [message]="pendingDecision()?.republish
        ? 'The review will remain published and continue to count towards the rating.'
        : 'The review will be removed from the public profile and excluded from the rating.'"
      inputLabel="Decision note"
      inputPlaceholder="Explain the evidence and reason for this decision"
      [inputRequired]="true"
      [maxLength]="1000"
      [confirmLabel]="pendingDecision()?.republish ? 'Keep review' : 'Remove review'"
      [tone]="pendingDecision()?.republish ? 'primary' : 'danger'"
      [busy]="decisionLoading()"
      busyLabel="Saving decision…"
      (cancelled)="pendingDecision.set(null)"
      (confirmed)="confirmDecision($event)" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminReviewsComponent {
  private readonly service = inject(ReviewService);
  private readonly errors = inject(ErrorMessageService);

  readonly disputedReviews = signal<DisputedReviewDto[]>([]);
  readonly disputedTotal = signal(0);
  readonly loading = signal(true);
  readonly decisionLoading = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly pendingDecision = signal<PendingDecision | null>(null);

  constructor() { this.load(); }

  direction(value: ReviewDirection): string {
    return value === ReviewDirection.OwnerToTenant ? 'Owner reviewed a tenant' : 'Tenant reviewed an owner';
  }

  formatCategory(value: string): string {
    const formatted = value.replace(/([a-z])([A-Z])/g, '$1 $2');
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }

  openDecision(review: DisputedReviewDto, republish: boolean): void {
    this.pendingDecision.set({ review, republish });
  }

  confirmDecision(resolution: string): void {
    const decision = this.pendingDecision();
    if (!decision || this.decisionLoading()) return;

    this.decisionLoading.set(true);
    this.error.set('');
    this.success.set('');

    this.service.resolveDispute(decision.review.reviewId, decision.republish, resolution.trim())
      .pipe(finalize(() => this.decisionLoading.set(false)))
      .subscribe({
        next: () => {
          this.success.set(decision.republish
            ? 'The review was checked and kept on the profile.'
            : 'The review was checked and removed from the profile.');
          this.pendingDecision.set(null);
          this.load(false);
        },
        error: (error: unknown) => this.error.set(this.errors.getMessage(error))
      });
  }

  private load(showLoading = true): void {
    if (showLoading) this.loading.set(true);
    this.error.set('');
    this.service.getDisputed(1, 100)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => {
          this.disputedReviews.set(result.items);
          this.disputedTotal.set(result.totalCount);
        },
        error: (error: unknown) => this.error.set(this.errors.getMessage(error))
      });
  }
}
