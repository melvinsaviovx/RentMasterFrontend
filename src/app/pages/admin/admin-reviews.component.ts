import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { ReviewService } from '../../core/services/review.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { PendingReviewDto, ReviewDirection } from '../../models/api.models';

@Component({
  selector: 'app-admin-reviews',
  standalone: true,
  imports: [DatePipe],
  template: `
    <header class="page-header"><div><span class="eyebrow">Moderator queue</span><h1>Pending reviews</h1><p>Publish fair, relevant feedback and reject abusive or privacy-invasive content.</p></div><span class="badge warning large">{{ reviews().length }} on this page</span></header>
    @if (error()) { <div class="alert error">{{ error() }}</div> }
    @if (loading()) { <div class="loading-state"><span class="spinner"></span><p>Loading review queue…</p></div> }
    @else if (reviews().length === 0) { <section class="empty-state"><span>✓</span><h2>Queue is clear</h2><p>There are no pending reviews.</p></section> }
    @else {
      <section class="review-grid admin-review-grid">
        @for (review of reviews(); track review.id) {
          <article class="panel public-review"><div class="review-heading"><div><span class="eyebrow">{{ direction(review.direction) }}</span><div class="stars">{{ starText(review.overallRating) }}</div></div><span>{{ review.submittedAtUtc | date:'medium' }}</span></div>
            @if (review.comment) { <blockquote>{{ review.comment }}</blockquote> } @else { <p class="muted">No written comment.</p> }
            <div class="score-grid">@for (score of review.scores; track score.category) { <div><span>{{ formatCategory(score.category) }}</span><strong>{{ score.score }}/5</strong></div> }</div>
            <div class="moderation-ids"><small>Tenancy: <code>{{ review.tenancyId }}</code></small><small>Reviewer: <code>{{ review.reviewerUserId }}</code></small><small>Subject: <code>{{ review.subjectUserId }}</code></small></div>
            <div class="card-actions"><button class="button danger" type="button" (click)="decide(review, false)">Reject</button><button class="button primary" type="button" (click)="decide(review, true)">Publish</button></div>
          </article>
        }
      </section>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminReviewsComponent {
  private readonly service = inject(ReviewService);
  private readonly errors = inject(ErrorMessageService);
  readonly reviews = signal<PendingReviewDto[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  constructor() { this.load(); }
  direction(value: ReviewDirection): string { return value === ReviewDirection.OwnerToTenant ? 'Owner reviewing tenant' : 'Tenant reviewing owner'; }
  starText(rating: number): string { return '★'.repeat(rating) + '☆'.repeat(5 - rating); }
  formatCategory(value: string): string { return value.replace(/([a-z])([A-Z])/g, '$1 $2'); }
  decide(review: PendingReviewDto, publish: boolean): void {
    const reason = publish ? null : prompt('Rejection reason (required):');
    if (!publish && !reason?.trim()) return;
    if (!confirm(`${publish ? 'Publish' : 'Reject'} this review?`)) return;
    this.service.decide(review.id, publish, reason?.trim() || null).subscribe({ next: () => this.load(), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) });
  }
  private load(): void { this.loading.set(true); this.service.getPending().pipe(finalize(() => this.loading.set(false))).subscribe({ next: (result) => this.reviews.set(result.items), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) }); }
}
