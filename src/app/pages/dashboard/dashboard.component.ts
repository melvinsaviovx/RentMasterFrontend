import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import { VerificationService } from '../../core/services/verification.service';
import { PropertyService } from '../../core/services/property.service';
import { ApplicationService } from '../../core/services/application.service';
import { TenancyService } from '../../core/services/tenancy.service';
import { ReviewService } from '../../core/services/review.service';
import { VerificationStatus, VerificationStatusDto } from '../../models/api.models';
import { documentTypeLabel } from '../../shared/status-labels';

interface DashboardStat {
  icon: string;
  value: string | number;
  label: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink],
  template: `
    <header class="page-header hero-header">
      <div>
        <span class="eyebrow">Overview</span>
        <h1>{{ greeting() }}</h1>
        <p>{{ heroDescription() }}</p>
      </div>
      @if (auth.hasAnyRole(['Owner'])) {
        <a class="button primary" routerLink="/owner/properties/new">+ Add property</a>
      } @else if (auth.hasAnyRole(['Tenant'])) {
        <a class="button primary" routerLink="/properties/search">Find a home</a>
      } @else if (auth.hasAnyRole(['Admin', 'Moderator'])) {
        <a class="button primary" routerLink="/admin/verification">Open KYC queue</a>
      }
    </header>

    @if (verification() && !verification()!.isComplete && auth.hasAnyRole(['Owner', 'Tenant'])) {
      <section class="notice-card warning-notice">
        <div class="notice-icon">!</div>
        <div>
          <strong>{{ identityStatus() === 'Pending review' ? 'Identity document is under review' : 'Verify with Aadhaar or Passport' }}</strong>
          <p>{{ verificationNotice() }}</p>
        </div>
        <a class="button secondary" routerLink="/verification">{{ identityStatus() === 'Pending review' ? 'View status' : 'Continue KYC' }}</a>
      </section>
    }

    @if (auth.hasAnyRole(['Admin', 'Moderator'])) {
      <section class="notice-card info-notice">
        <div class="notice-icon">i</div>
        <div><strong>You are a document reviewer</strong><p>Only Admin and Moderator accounts can open private KYC files and record approval or rejection decisions. Every request is captured by the API audit middleware.</p></div>
      </section>
    }

    <section class="stats-grid">
      @for (stat of stats(); track stat.label) {
        <article class="stat-card">
          <span>{{ stat.icon }}</span>
          <div><strong>{{ stat.value }}</strong><small>{{ stat.label }}</small></div>
        </article>
      }
    </section>

    <section class="dashboard-grid">
      <article class="panel quick-panel">
        <div class="panel-heading"><div><span class="eyebrow">Shortcuts</span><h2>What would you like to do?</h2></div></div>
        <div class="quick-actions">
          @if (auth.hasAnyRole(['Tenant'])) {
            <a routerLink="/properties/search"><span>⌕</span><div><strong>Search properties</strong><small>Browse published homes without exposing exact addresses.</small></div><b>→</b></a>
            <a routerLink="/applications"><span>✉</span><div><strong>View applications</strong><small>Track submitted, shortlisted and accepted applications.</small></div><b>→</b></a>
          }
          @if (auth.hasAnyRole(['Owner'])) {
            <a routerLink="/owner/properties"><span>▦</span><div><strong>Manage properties</strong><small>Create, publish, update and review applicants.</small></div><b>→</b></a>
          }
          @if (auth.hasAnyRole(['Owner', 'Tenant'])) {
            <a routerLink="/tenancies"><span>⌂</span><div><strong>Manage tenancies</strong><small>Confirm, schedule move-out and close verified rental relationships.</small></div><b>→</b></a>
            <a routerLink="/messages"><span>✉</span><div><strong>Owner–tenant messages</strong><small>Keep property, application and tenancy discussions in one thread.</small></div><b>→</b></a>
            <a routerLink="/reputation"><span>★</span><div><strong>Check reputation</strong><small>View verified reviews using a privacy-safe profile code.</small></div><b>→</b></a>
          }
          @if (auth.hasAnyRole(['Admin', 'Moderator'])) {
            <a routerLink="/admin/verification"><span>◈</span><div><strong>Review KYC documents</strong><small>Open protected files and approve or reject pending identity submissions.</small></div><b>→</b></a>
            <a routerLink="/admin/reviews"><span>⚑</span><div><strong>Moderate rental reviews</strong><small>Publish fair feedback and reject abusive or private content.</small></div><b>→</b></a>
          }
        </div>
      </article>

      @if (auth.hasAnyRole(['Owner', 'Tenant'])) {
        <article class="panel profile-panel">
          <span class="eyebrow">Your public identity</span>
          <h2>{{ auth.profileCode() }}</h2>
          <p>Share this code when another verified user needs to view your published reputation. Never share Aadhaar, Passport, phone or email for reputation lookup.</p>
          <div class="profile-meta"><span>Signed in as</span><strong>{{ auth.email() }}</strong></div>
          <div class="profile-meta"><span>Role</span><strong>{{ auth.roles().join(', ') }}</strong></div>
          <a class="button secondary wide" [routerLink]="['/reputation']" [queryParams]="{ code: auth.profileCode() }">View my reputation</a>
        </article>
      } @else {
        <article class="panel profile-panel moderation-profile">
          <img src="/assets/brand/rent-master-icon.png" alt="Rent Master logo">
          <span class="eyebrow">Moderation responsibility</span>
          <h2>Protect user trust</h2>
          <p>Review only what is necessary, make consistent decisions, provide useful rejection reasons, and never expose identity files to owners or tenants.</p>
          <div class="profile-meta"><span>Signed in as</span><strong>{{ auth.email() }}</strong></div>
          <div class="profile-meta"><span>Access role</span><strong>{{ auth.roles().join(', ') }}</strong></div>
        </article>
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardComponent {
  readonly auth = inject(AuthService);
  private readonly verificationService = inject(VerificationService);
  private readonly propertyService = inject(PropertyService);
  private readonly applicationService = inject(ApplicationService);
  private readonly tenancyService = inject(TenancyService);
  private readonly reviewService = inject(ReviewService);

  readonly verification = signal<VerificationStatusDto | null>(null);
  readonly propertyCount = signal(0);
  readonly applicationCount = signal(0);
  readonly tenancyCount = signal(0);
  readonly pendingDocumentCount = signal(0);
  readonly pendingReviewCount = signal(0);

  readonly greeting = computed(() => {
    const role = this.auth.primaryRole();
    if (role === 'Owner') return 'Welcome to your owner workspace';
    if (role === 'Tenant') return 'Welcome to your tenant workspace';
    return 'Welcome to the moderation workspace';
  });

  readonly heroDescription = computed(() => this.auth.hasAnyRole(['Admin', 'Moderator'])
    ? 'Review identity documents and rental feedback through protected moderation queues.'
    : 'Track your rental activity, verification and next actions from one place.');

  readonly identityStatus = computed(() => {
    const current = this.verification();
    if (!current) return 'Unavailable';
    if (current.isComplete) return 'Verified';
    if (current.documents.some((document) => document.status === VerificationStatus.Pending)) return 'Pending review';
    if (current.documents.some((document) => document.status === VerificationStatus.Rejected)) return 'Action required';
    if (current.documents.length === 0) return 'Not submitted';
    return 'Incomplete';
  });

  readonly verificationNotice = computed(() => {
    const current = this.verification();
    if (!current) return 'Verification status is temporarily unavailable.';
    const accepted = [...new Set(current.requiredDocuments)]
      .map((type) => documentTypeLabel[type])
      .join(' or ');
    const minimum = Math.max(1, current.minimumVerifiedDocuments ?? 1);

    if (this.identityStatus() === 'Pending review') {
      return 'A Rent Master Admin or Moderator will review your submitted identity document. Only one approved document is required.';
    }
    if (this.identityStatus() === 'Action required') {
      return 'The submitted document was rejected. Correct and resubmit it, or choose the other accepted document.';
    }
    return `Submit ${accepted || 'an accepted identity document'}. Any ${minimum} approved document${minimum > 1 ? 's are' : ' is'} enough to complete verification.`;
  });

  readonly stats = computed<DashboardStat[]>(() => {
    if (this.auth.hasAnyRole(['Admin', 'Moderator'])) {
      return [
        { icon: '◈', value: this.pendingDocumentCount(), label: 'Pending KYC documents' },
        { icon: '⚑', value: this.pendingReviewCount(), label: 'Pending rental reviews' },
        { icon: '✓', value: this.auth.primaryRole() ?? 'Reviewer', label: 'Access role' }
      ];
    }

    const result: DashboardStat[] = [
      { icon: '✓', value: this.identityStatus(), label: 'Identity status' },
      { icon: '⌂', value: this.tenancyCount(), label: 'Tenancies' }
    ];
    if (this.auth.hasAnyRole(['Owner'])) result.splice(1, 0, { icon: '▦', value: this.propertyCount(), label: 'Properties' });
    if (this.auth.hasAnyRole(['Tenant'])) result.splice(1, 0, { icon: '✉', value: this.applicationCount(), label: 'Applications' });
    return result;
  });

  constructor() {
    if (this.auth.hasAnyRole(['Admin', 'Moderator'])) {
      forkJoin({
        documents: this.verificationService.getPending(1, 1).pipe(catchError(() => of({ items: [], page: 1, pageSize: 1, totalCount: 0 }))),
        reviews: this.reviewService.getPending(1, 1).pipe(catchError(() => of({ items: [], page: 1, pageSize: 1, totalCount: 0 })))
      }).subscribe(({ documents, reviews }) => {
        this.pendingDocumentCount.set(documents.totalCount);
        this.pendingReviewCount.set(reviews.totalCount);
      });
      return;
    }

    const ownerRequest = this.auth.hasAnyRole(['Owner'])
      ? this.propertyService.getMine(1, 1).pipe(catchError(() => of({ items: [], page: 1, pageSize: 1, totalCount: 0 })))
      : of({ items: [], page: 1, pageSize: 1, totalCount: 0 });
    const tenantRequest = this.auth.hasAnyRole(['Tenant'])
      ? this.applicationService.getMine(1, 1).pipe(catchError(() => of({ items: [], page: 1, pageSize: 1, totalCount: 0 })))
      : of({ items: [], page: 1, pageSize: 1, totalCount: 0 });

    forkJoin({
      verification: this.verificationService.getStatus().pipe(catchError(() => of(null))),
      properties: ownerRequest,
      applications: tenantRequest,
      tenancies: this.tenancyService.getMine(1, 1).pipe(catchError(() => of({ items: [], page: 1, pageSize: 1, totalCount: 0 })))
    }).subscribe(({ verification, properties, applications, tenancies }) => {
      this.verification.set(verification);
      this.propertyCount.set(properties.totalCount);
      this.applicationCount.set(applications.totalCount);
      this.tenancyCount.set(tenancies.totalCount);
    });
  }
}
