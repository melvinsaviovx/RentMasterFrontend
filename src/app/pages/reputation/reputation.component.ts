import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { ReputationService } from '../../core/services/reputation.service';
import { ReviewService } from '../../core/services/review.service';
import { AuthService } from '../../core/services/auth.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { PublicReviewDto, ReputationProfileDto } from '../../models/api.models';

@Component({
  selector: 'app-reputation',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, DecimalPipe],
  template: `
    <header class="page-header"><div><span class="eyebrow">Privacy-safe rental history</span><h1>Reputation profile</h1><p>Your own profile loads automatically. To view another user, use only the public profile code shown in Rent Master.</p></div></header>
    <section class="panel reputation-search"><form [formGroup]="form" (ngSubmit)="search()"><label class="field"><span>Public profile code</span><input formControlName="code" placeholder="RM-XXXXXX"></label><button class="button primary" type="submit" [disabled]="loading()">{{ loading() ? 'Searching…' : 'View reputation' }}</button><button class="button ghost" type="button" (click)="useMyCode()">Use my code</button></form></section>
    @if (error()) { <div class="alert error">{{ error() }}</div> }
    @if (profile(); as item) {
      <section class="reputation-hero panel"><div class="reputation-avatar">{{ initials(item.displayName) }}</div><div><span class="eyebrow">{{ item.roles.join(' · ') }}</span><h1>{{ item.displayName }}</h1><p>{{ item.publicProfileCode }}</p></div><div class="rating-summary"><strong>{{ item.averageRating == null ? '—' : (item.averageRating | number:'1.1-2') }}</strong><span>★ average rating</span><small>{{ item.totalPublishedReviews }} published reviews</small></div></section>
      @if (item.reviews.items.length === 0) { <section class="empty-state"><span>★</span><h2>No published reviews</h2><p>This user does not have moderated public feedback yet.</p></section> }
      @else {
        <section class="review-grid">
          @for (review of item.reviews.items; track review.id) {
            <article class="panel public-review"><div class="review-heading"><div><span class="eyebrow">{{ review.reviewerType }}</span><div class="stars">{{ starText(review.overallRating) }}</div></div><span>{{ review.publishedAtUtc | date:'mediumDate' }}</span></div>
              @if (review.comment) { <blockquote>{{ review.comment }}</blockquote> }
              <div class="score-grid">@for (score of review.scores; track score.category) { <div><span>{{ formatCategory(score.category) }}</span><strong>{{ score.score }}/5</strong></div> }</div>
              @if (review.isDisputed) { <div class="badge warning">Review disputed</div> }
              @if (isOwnProfile() && !review.isDisputed) { <button class="text-button danger-text" type="button" (click)="dispute(review)">Dispute this review</button> }
            </article>
          }
        </section>
      }
    } @else if (!loading() && searched()) {
      <section class="empty-state"><span>⌕</span><h2>Profile not available</h2><p>Check the code and try again.</p></section>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReputationComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ReputationService);
  private readonly reviews = inject(ReviewService);
  private readonly auth = inject(AuthService);
  private readonly errors = inject(ErrorMessageService);
  private readonly route = inject(ActivatedRoute);
  readonly form = this.fb.nonNullable.group({ code: ['', [Validators.required, Validators.minLength(3)]] });
  readonly profile = signal<ReputationProfileDto | null>(null);
  readonly loading = signal(false);
  readonly searched = signal(false);
  readonly error = signal('');

  constructor() {
    const code = this.route.snapshot.queryParamMap.get('code');
    this.form.controls.code.setValue(code || this.auth.profileCode());
    this.search();
  }
  useMyCode(): void { this.form.controls.code.setValue(this.auth.profileCode()); this.search(); }
  isOwnProfile(): boolean { return this.profile()?.publicProfileCode === this.auth.profileCode(); }
  initials(name: string): string { return name.split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase(); }
  starText(rating: number): string { return '★'.repeat(rating) + '☆'.repeat(5 - rating); }
  formatCategory(value: string): string { return value.replace(/([a-z])([A-Z])/g, '$1 $2'); }

  search(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.loading.set(true); this.searched.set(true); this.error.set(''); this.profile.set(null);
    this.service.getByCode(this.form.controls.code.value).pipe(finalize(() => this.loading.set(false))).subscribe({ next: (profile) => this.profile.set(profile), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) });
  }
  dispute(review: PublicReviewDto): void {
    const reason = prompt('Explain why this published review should be disputed:');
    if (!reason?.trim()) return;
    this.reviews.dispute(review.id, reason.trim()).subscribe({ next: () => this.search(), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) });
  }
}
