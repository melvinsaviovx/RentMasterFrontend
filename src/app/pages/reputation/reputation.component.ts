import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { ReputationService } from '../../core/services/reputation.service';
import { ReviewService } from '../../core/services/review.service';
import { PublicReviewDto, ReputationProfileDto } from '../../models/api.models';
import { ActionDialogComponent } from '../../shared/action-dialog.component';
import { RatingStarsComponent } from '../../shared/rating-stars.component';

interface CategoryAverage {
  category: string;
  label: string;
  average: number;
}

@Component({
  selector: 'app-reputation',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe, DecimalPipe, ActionDialogComponent, RatingStarsComponent],
  template: `
    <header class="page-header">
      <div>
        <span class="eyebrow">Verified tenancy feedback</span>
        <h1>Reputation</h1>
        <p>View feedback connected to completed tenancies. Search only with a Rent Master public profile code.</p>
      </div>
    </header>

    <section class="panel reputation-search">
      <form [formGroup]="form" (ngSubmit)="search()">
        <label class="field reputation-code-field">
          <span>Public profile code</span>
          <input
            formControlName="code"
            autocomplete="off"
            spellcheck="false"
            placeholder="Enter profile code"
            (input)="normalizeCode()">
          @if (form.controls.code.touched && form.controls.code.invalid) {
            <small class="field-error">Enter a valid Rent Master profile code.</small>
          }
        </label>
        <button class="button primary" type="submit" [disabled]="loading()">{{ loading() ? 'Loading…' : 'View reputation' }}</button>
        <button class="button ghost" type="button" [disabled]="loading() || !auth.profileCode()" (click)="useMyCode()">My profile</button>
      </form>
      <p class="privacy-inline">Phone numbers, email addresses and identity-document numbers cannot be used for reputation lookup.</p>
    </section>

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (success()) { <div class="alert success" role="status">{{ success() }}</div> }

    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading reputation profile…</p></div>
    } @else if (profile(); as item) {
      <section class="reputation-hero panel">
        <div class="reputation-person">
          <div class="reputation-avatar">{{ initials(item.displayName) }}</div>
          <div>
            <span class="eyebrow">{{ roleLabel(item.roles, item.isIdentityVerified) }}</span>
            <h2>{{ item.displayName }}</h2>
            <p>{{ item.publicProfileCode }} @if (isOwnProfile()) { <span class="you-chip">Your profile</span> }</p>
          </div>
        </div>

        <div class="rating-summary" [class.empty]="item.averageRating == null">
          @if (item.averageRating == null) {
            <strong>New</strong>
            <span>No published rating yet</span>
            <small>Reviews appear after both parties complete and approve the tenancy closure.</small>
          } @else {
            <div class="rating-number"><strong>{{ item.averageRating | number:'1.1-1' }}</strong><span>/5</span></div>
            <app-rating-stars [rating]="item.averageRating" />
            <small>Based on {{ item.totalPublishedReviews }} verified {{ item.totalPublishedReviews === 1 ? 'review' : 'reviews' }}</small>
          }
        </div>
      </section>

      @if (publishedReviews().length > 0) {
        <section class="reputation-insights">
          <article class="panel rating-breakdown">
            <div class="panel-heading"><div><span class="eyebrow">Published ratings</span><h2>Review distribution</h2></div></div>
            @for (score of ratingScale; track score) {
              <div class="rating-distribution-row">
                <span>{{ score }} star</span>
                <div class="rating-track"><span [style.width.%]="distributionPercentage(score)"></span></div>
                <strong>{{ distributionCount(score) }}</strong>
              </div>
            }
          </article>

          <article class="panel category-breakdown">
            <div class="panel-heading"><div><span class="eyebrow">Published categories</span><h2>Experience highlights</h2></div></div>
            @for (category of categoryAverages(); track category.category) {
              <div class="category-average-row">
                <div><span>{{ category.label }}</span><strong>{{ category.average | number:'1.1-1' }}/5</strong></div>
                <div class="rating-track"><span [style.width.%]="category.average * 20"></span></div>
              </div>
            }
          </article>
        </section>
      }

      @if (item.reviews.items.length === 0) {
        <section class="empty-state"><span aria-hidden="true">★</span><h2>No published reviews yet</h2><p>This profile has not received feedback from a completed tenancy yet.</p></section>
      } @else {
        <section class="review-list-heading">
          <div><span class="eyebrow">Published feedback</span><h2>Verified tenancy reviews</h2></div>
          <div class="review-count-summary">
            <span>{{ item.totalPublishedReviews }} published</span>
          </div>
        </section>

        <section class="review-grid">
          @for (review of item.reviews.items; track review.id) {
            <article class="panel public-review">
              <div class="review-heading">
                <div>
                  <span class="eyebrow">{{ review.reviewerType }}</span>
                  <div class="review-rating-line"><app-rating-stars [rating]="review.overallRating" [compact]="true" /><strong>{{ review.overallRating }}/5</strong></div>
                </div>
                <time [attr.datetime]="review.publishedAtUtc">{{ review.publishedAtUtc | date:'mediumDate' }}</time>
              </div>

              @if (review.comment) {
                <blockquote>{{ review.comment }}</blockquote>
              } @else {
                <p class="muted">The reviewer submitted category ratings without a written comment.</p>
              }

              <div class="score-grid">
                @for (score of review.scores; track score.category) {
                  <div>
                    <span>{{ formatCategory(score.category) }}</span>
                    <strong>{{ score.score }}/5</strong>
                  </div>
                }
              </div>

              <footer class="review-footer">
                <div class="review-status-labels">
                  <span class="verified-review-label">Verified completed tenancy</span>
                  @if (review.isDisputed) {
                    <span class="review-under-check">Reported for review</span>
                  }
                </div>
                @if (isOwnProfile() && !review.isDisputed) {
                  <button class="text-button danger-text" type="button" (click)="openDispute(review)">Report an issue</button>
                }
              </footer>
            </article>
          }
        </section>
      }
    } @else if (notFound()) {
      <section class="empty-state"><span aria-hidden="true">?</span><h2>Profile not found</h2><p>Check the public profile code and try again.</p></section>
    }

    <app-action-dialog
      [open]="!!reviewToDispute()"
      eyebrow="Review dispute"
      title="Report a problem with this review"
      message="Explain what is inaccurate, abusive or exposes private information. The review will remain published until an authorised reviewer records a decision."
      inputLabel="Reason for dispute"
      inputPlaceholder="Describe the specific problem with this review"
      [inputRequired]="true"
      [maxLength]="1000"
      confirmLabel="Submit dispute"
      tone="danger"
      [busy]="disputeLoading()"
      busyLabel="Submitting…"
      (cancelled)="reviewToDispute.set(null)"
      (confirmed)="submitDispute($event)" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReputationComponent {
  readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(ReputationService);
  private readonly reviews = inject(ReviewService);
  private readonly errors = inject(ErrorMessageService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly form = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^(?:RM-)?[A-Z0-9_-]{8,20}$/)]]
  });
  readonly profile = signal<ReputationProfileDto | null>(null);
  readonly loading = signal(false);
  readonly searched = signal(false);
  readonly notFound = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly disputeLoading = signal(false);
  readonly reviewToDispute = signal<PublicReviewDto | null>(null);
  readonly ratingScale = [5, 4, 3, 2, 1];

  readonly publishedReviews = computed(() => this.profile()?.reviews.items ?? []);

  readonly categoryAverages = computed<CategoryAverage[]>(() =>
    (this.profile()?.categoryAverages ?? []).map((item) => ({
      category: item.category,
      label: this.formatCategory(item.category),
      average: item.average
    })));


  constructor() {
    const code = this.route.snapshot.queryParamMap.get('code');
    if (code) {
      this.form.controls.code.setValue(code.toUpperCase());
      this.search();
      return;
    }

    this.useMyCode();
  }

  normalizeCode(): void {
    const control = this.form.controls.code;
    const normalized = control.value.toUpperCase().replace(/\s+/g, '');
    if (normalized !== control.value) control.setValue(normalized, { emitEvent: false });
  }

  useMyCode(): void {
    const code = this.auth.profileCode();
    if (!code) return;
    this.form.controls.code.setValue(code);
    this.loadProfile();
  }

  isOwnProfile(): boolean {
    return this.profile()?.publicProfileCode === this.auth.profileCode();
  }

  initials(name: string): string {
    return name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'RM';
  }

  roleLabel(roles: string[], isIdentityVerified: boolean): string {
    const verification = isIdentityVerified ? 'Verified ' : '';
    if (roles.includes('Owner') && roles.includes('Tenant')) return `${verification}owner and tenant`;
    if (roles.includes('Owner')) return `${verification}property owner`;
    if (roles.includes('Tenant')) return `${verification}tenant`;
    return 'Rent Master member';
  }

  formatCategory(value: string): string {
    const formatted = value.replace(/([a-z])([A-Z])/g, '$1 $2');
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  }

  distributionCount(score: number): number {
    return this.profile()?.ratingDistribution.find((item) => item.rating === score)?.count ?? 0;
  }

  distributionPercentage(score: number): number {
    const total = this.profile()?.totalPublishedReviews ?? 0;
    return total === 0 ? 0 : (this.distributionCount(score) / total) * 100;
  }

  search(): void {
    this.normalizeCode();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const code = this.form.controls.code.value;
    this.loading.set(true);
    this.searched.set(true);
    this.error.set('');
    this.success.set('');
    this.notFound.set(false);
    this.profile.set(null);
    void this.router.navigate([], { relativeTo: this.route, queryParams: { code }, queryParamsHandling: 'merge', replaceUrl: true });

    this.loadProfile();
  }

  openDispute(review: PublicReviewDto): void {
    this.reviewToDispute.set(review);
  }

  submitDispute(reason: string): void {
    const review = this.reviewToDispute();
    if (!review || this.disputeLoading()) return;
    this.disputeLoading.set(true);
    this.error.set('');
    this.reviews.dispute(review.id, reason.trim()).pipe(finalize(() => this.disputeLoading.set(false))).subscribe({
      next: () => {
        this.reviewToDispute.set(null);
        this.success.set('Review reported. An authorised reviewer will check it and record a decision.');
        this.reloadProfileAfterDispute();
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  private reloadProfileAfterDispute(): void {
    this.loadProfile();
  }

  private loadProfile(): void {
    const code = this.form.controls.code.value;
    this.loading.set(true);
    this.searched.set(true);
    this.error.set('');
    this.notFound.set(false);
    this.profile.set(null);

    this.service.getByCode(code, 1, 100)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
      next: (profile) => {
        this.profile.set(profile);
        if (profile.publicProfileCode !== this.form.controls.code.value) {
          this.form.controls.code.setValue(profile.publicProfileCode, { emitEvent: false });
        }
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: { code: profile.publicProfileCode },
          queryParamsHandling: 'merge',
          replaceUrl: true
        });
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse && error.status === 404) {
          this.notFound.set(true);
          return;
        }
        if (error instanceof HttpErrorResponse && error.status >= 500) {
          this.error.set('The reputation profile could not be loaded. Refresh the page after restarting Rent Master.');
          return;
        }
        this.error.set(this.errors.getMessage(error));
      }
    });
  }
}
