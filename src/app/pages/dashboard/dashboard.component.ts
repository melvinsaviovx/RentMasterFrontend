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
import { MaintenanceService } from '../../core/services/maintenance.service';
import { VerificationStatus, VerificationStatusDto } from '../../models/api.models';
import { documentTypeLabel } from '../../shared/status-labels';
import { AppIconComponent } from '../../shared/app-icon.component';

interface DashboardStat {
  icon: string;
  value: string | number;
  label: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, AppIconComponent],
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
      } @else if (auth.hasAnyRole(['Maintenance'])) {
        <a class="button primary" routerLink="/maintenance">Open my jobs</a>
      } @else if (auth.hasAnyRole(['Admin', 'Moderator'])) {
        <a class="button primary" routerLink="/admin/verification">Open identity reviews</a>
      }
    </header>

    @if (verification() && !verification()!.isComplete && auth.hasAnyRole(['Owner', 'Tenant'])) {
      <section class="notice-card warning-notice">
        <div class="notice-icon">!</div>
        <div>
          <strong>{{ identityStatus() === 'Pending review' ? 'Identity document is under review' : 'Verify with Aadhaar or Passport' }}</strong>
          <p>{{ verificationNotice() }}</p>
        </div>
        <a class="button secondary" routerLink="/verification">{{ identityStatus() === 'Pending review' ? 'View status' : 'Continue verification' }}</a>
      </section>
    }

    @if (auth.hasAnyRole(['Admin', 'Moderator'])) {
      <section class="notice-card info-notice">
        <div class="notice-icon">i</div>
        <div><strong>You have authorised review access</strong><p>Check identity submissions, reported reviews and support requests carefully. Every decision is recorded.</p></div>
      </section>
    }

    <section class="stats-grid">
      @for (stat of stats(); track stat.label) {
        <article class="stat-card">
          <span><app-icon [name]="stat.icon" /></span>
          <div><strong>{{ stat.value }}</strong><small>{{ stat.label }}</small></div>
        </article>
      }
    </section>

    <section class="dashboard-grid">
      <article class="panel quick-panel">
        <div class="panel-heading"><div><span class="eyebrow">Shortcuts</span><h2>What would you like to do?</h2></div></div>
        <div class="quick-actions">
          @if (auth.hasAnyRole(['Tenant'])) {
            <a routerLink="/properties/search"><span><app-icon name="search" /></span><div><strong>Search properties</strong><small>Browse published homes without exposing exact addresses.</small></div><b><app-icon name="arrow-right" /></b></a>
            <a routerLink="/applications"><span><app-icon name="application" /></span><div><strong>View applications</strong><small>Track submitted, shortlisted and accepted applications.</small></div><b><app-icon name="arrow-right" /></b></a>
          }
          @if (auth.hasAnyRole(['Owner'])) {
            <a routerLink="/owner/properties"><span><app-icon name="property" /></span><div><strong>Manage properties</strong><small>Create, publish, update and review applicants.</small></div><b><app-icon name="arrow-right" /></b></a>
          }
          @if (auth.hasAnyRole(['Owner', 'Tenant'])) {
            <a routerLink="/tenancies"><span><app-icon name="tenancy" /></span><div><strong>Manage tenancies</strong><small>Confirm move-in, manage approved dates and complete handovers.</small></div><b><app-icon name="arrow-right" /></b></a>
            <a routerLink="/messages"><span><app-icon name="messages" /></span><div><strong>Owner–tenant messages</strong><small>Keep property, application and tenancy discussions in one thread.</small></div><b><app-icon name="arrow-right" /></b></a>
            <a routerLink="/reputation"><span><app-icon name="reputation" /></span><div><strong>Check reputation</strong><small>View verified reviews using a privacy-safe profile code.</small></div><b><app-icon name="arrow-right" /></b></a>
          }
          @if (auth.hasAnyRole(['Maintenance'])) {
            <a routerLink="/maintenance"><span><app-icon name="property" /></span><div><strong>View assigned jobs</strong><small>Start work, add a maintenance note and mark completed jobs ready for owner closure.</small></div><b><app-icon name="arrow-right" /></b></a>
          }
          @if (auth.hasAnyRole(['Admin', 'Moderator'])) {
            <a routerLink="/admin/verification"><span><app-icon name="moderation" /></span><div><strong>Review identity documents</strong><small>Open protected files and approve or reject pending identity submissions.</small></div><b><app-icon name="arrow-right" /></b></a>
            <a routerLink="/admin/reviews"><span><app-icon name="review" /></span><div><strong>Check reported reviews</strong><small>Reviews publish automatically. Check only feedback reported by the reviewed person.</small></div><b><app-icon name="arrow-right" /></b></a>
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
      } @else if (auth.hasAnyRole(['Maintenance'])) {
        <article class="panel profile-panel maintenance-profile">
          <span class="eyebrow">Restricted access</span>
          <h2>Maintenance account</h2>
          <p>This login is limited to jobs assigned to you. Owner, tenant, identity, payment and review data stay outside this workspace.</p>
          <div class="profile-meta"><span>Signed in as</span><strong>{{ auth.email() }}</strong></div>
          <a class="button secondary wide" routerLink="/maintenance">Open maintenance jobs</a>
        </article>
      } @else {
        <article class="panel profile-panel moderation-profile">
          <img src="/assets/brand/rent-master-icon.png" alt="Rent Master logo">
          <span class="eyebrow">Reviewer responsibility</span>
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
  private readonly maintenanceService = inject(MaintenanceService);

  readonly verification = signal<VerificationStatusDto | null>(null);
  readonly propertyCount = signal(0);
  readonly applicationCount = signal(0);
  readonly tenancyCount = signal(0);
  readonly pendingDocumentCount = signal(0);
  readonly pendingReviewCount = signal(0);
  readonly maintenanceCount = signal(0);

  readonly greeting = computed(() => {
    const role = this.auth.primaryRole();
    if (role === 'Owner') return 'Welcome to your owner workspace';
    if (role === 'Tenant') return 'Welcome to your tenant workspace';
    if (role === 'Maintenance') return 'Welcome to your maintenance workspace';
    return 'Welcome to the review workspace';
  });

  readonly heroDescription = computed(() => {
    if (this.auth.hasAnyRole(['Maintenance'])) return 'See assigned property jobs and keep each work status up to date.';
    if (this.auth.hasAnyRole(['Admin', 'Moderator'])) return 'Review identity documents, reported feedback and support requests from one place.';
    return 'Track your rental activity, verification and next actions from one place.';
  });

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
      return 'An authorised Rent Master reviewer will check your submitted identity document. Only one approved document is required.';
    }
    if (this.identityStatus() === 'Action required') {
      return 'The submitted document was rejected. Correct and resubmit it, or choose the other accepted document.';
    }
    return minimum === 1
      ? `Submit ${accepted || 'an accepted identity document'}. One approved document completes verification.`
      : `Submit ${accepted || 'accepted identity documents'}. ${minimum} approved documents are required.`;
  });

  readonly stats = computed<DashboardStat[]>(() => {
    if (this.auth.hasAnyRole(['Maintenance'])) {
      return [
        { icon: 'property', value: this.maintenanceCount(), label: 'Assigned maintenance jobs' },
        { icon: 'verification', value: 'Restricted', label: 'Account access' }
      ];
    }
    if (this.auth.hasAnyRole(['Admin', 'Moderator'])) {
      return [
        { icon: 'moderation', value: this.pendingDocumentCount(), label: 'Pending identity documents' },
        { icon: 'review', value: this.pendingReviewCount(), label: 'Reported reviews' },
        { icon: 'verification', value: this.auth.primaryRole() ?? 'Reviewer', label: 'Access role' }
      ];
    }

    const result: DashboardStat[] = [
      { icon: 'verification', value: this.identityStatus(), label: 'Identity status' },
      { icon: 'tenancy', value: this.tenancyCount(), label: 'Tenancies' }
    ];
    if (this.auth.hasAnyRole(['Owner'])) result.splice(1, 0, { icon: 'property', value: this.propertyCount(), label: 'Properties' });
    if (this.auth.hasAnyRole(['Tenant'])) result.splice(1, 0, { icon: 'application', value: this.applicationCount(), label: 'Applications' });
    return result;
  });

  constructor() {
    if (this.auth.hasAnyRole(['Maintenance'])) {
      this.maintenanceService.getMine(1, 100).pipe(
        catchError(() => of({ items: [], page: 1, pageSize: 100, totalCount: 0 }))
      ).subscribe((result) => this.maintenanceCount.set(result.totalCount));
      return;
    }

    if (this.auth.hasAnyRole(['Admin', 'Moderator'])) {
      forkJoin({
        documents: this.verificationService.getPending(1, 1).pipe(catchError(() => of({ items: [], page: 1, pageSize: 1, totalCount: 0 }))),
        disputes: this.reviewService.getDisputed(1, 1).pipe(catchError(() => of({ items: [], page: 1, pageSize: 1, totalCount: 0 })))
      }).subscribe(({ documents, disputes }) => {
        this.pendingDocumentCount.set(documents.totalCount);
        this.pendingReviewCount.set(disputes.totalCount);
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
