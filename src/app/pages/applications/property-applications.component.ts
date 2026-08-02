import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ApplicationService } from '../../core/services/application.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { RentalApplicationDto, RentalApplicationStatus } from '../../models/api.models';
import { applicationStatusLabel, statusClass } from '../../shared/status-labels';

@Component({
  selector: 'app-property-applications',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <a class="back-link" routerLink="/owner/properties">← Back to properties</a>
    <header class="page-header"><div><span class="eyebrow">Owner decisions</span><h1>Property applications</h1><p>Review applicant details, discuss the property and create a pending tenancy by accepting one application.</p></div><a class="button secondary" routerLink="/messages">Open messages</a></header>
    <section class="notice-card info-notice"><div class="notice-icon">i</div><div><strong>What Accept means</strong><p>Accepting creates a tenancy invitation. Accepting reserves the property immediately. It becomes occupied only after the selected tenant confirms it.</p></div></section>
    @if (error()) { <div class="alert error">{{ error() }}</div> }
    @if (loading()) { <div class="loading-state"><span class="spinner"></span><p>Loading applicants…</p></div> }
    @else if (applications().length === 0) { <section class="empty-state"><span>✉</span><h2>No applications</h2><p>No tenant has applied to this property yet.</p></section> }
    @else {
      <section class="card-list">
        @for (application of applications(); track application.id) {
          <article class="panel applicant-card">
            <div class="applicant-heading"><div class="avatar large">{{ initials(application.tenantDisplayName) }}</div><div><span class="eyebrow">Tenant applicant</span><h2>{{ application.tenantDisplayName }}</h2><a [routerLink]="['/reputation']" [queryParams]="{ code: application.tenantProfileCode }">{{ application.tenantProfileCode }} · View reputation →</a></div><span [class]="badgeClass(application.status)">{{ label(application.status) }}</span></div>
            <blockquote>{{ application.message }}</blockquote>
            <div class="application-meta"><div><span>Preferred move-in</span><strong>{{ application.expectedMoveInDate | date:'mediumDate' }}</strong></div><div><span>Planned lease end</span><strong>{{ application.expectedMoveOutDate ? (application.expectedMoveOutDate | date:'mediumDate') : 'Open-ended' }}</strong></div><div><span>Occupants</span><strong>{{ application.occupantCount }}</strong></div><div><span>Applied</span><strong>{{ application.createdAtUtc | date:'mediumDate' }}</strong></div></div>
            <div class="card-actions">
              <a class="button ghost" routerLink="/messages" [queryParams]="application.conversationId ? { conversation: application.conversationId } : null">Message applicant</a>
              @if (canDecide(application.status)) {
                <button class="button secondary" type="button" (click)="decide(application, 'shortlist')">Shortlist</button>
                <button class="button danger" type="button" (click)="decide(application, 'reject')">Reject</button>
                <button class="button primary" type="button" (click)="decide(application, 'accept')">Accept and invite</button>
              }
              @if (application.tenancyId) { <a class="button primary" routerLink="/tenancies">View tenancy invitation</a> }
            </div>
          </article>
        }
      </section>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PropertyApplicationsComponent {
  private readonly service = inject(ApplicationService);
  private readonly errors = inject(ErrorMessageService);
  private readonly route = inject(ActivatedRoute);
  private readonly propertyId = this.route.snapshot.paramMap.get('id') ?? '';
  readonly applications = signal<RentalApplicationDto[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  constructor() { this.load(); }
  label(status: RentalApplicationStatus): string { return applicationStatusLabel[status]; }
  badgeClass(status: RentalApplicationStatus): string { return statusClass(applicationStatusLabel[status]); }
  initials(name: string): string { return name.split(' ').filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toUpperCase(); }
  canDecide(status: RentalApplicationStatus): boolean { return status === RentalApplicationStatus.Submitted || status === RentalApplicationStatus.Shortlisted; }

  decide(application: RentalApplicationDto, action: 'shortlist' | 'accept' | 'reject'): void {
    if (action === 'accept' && !confirm(`Accept ${application.tenantDisplayName}'s application and create a tenancy invitation?`)) return;
    const reason = action === 'reject' ? prompt('Reason for rejection (recommended):') : prompt(`Optional note for ${action}:`);
    if (reason === null) return;
    const request$ = action === 'shortlist' ? this.service.shortlist(application.id, reason || null) : action === 'accept' ? this.service.accept(application.id, reason || null) : this.service.reject(application.id, reason || null);
    request$.subscribe({ next: () => this.load(), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) });
  }
  private load(): void { this.loading.set(true); this.service.getForProperty(this.propertyId).pipe(finalize(() => this.loading.set(false))).subscribe({ next: (result) => this.applications.set(result.items), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) }); }
}
