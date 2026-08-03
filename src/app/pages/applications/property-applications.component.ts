import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ApplicationService } from '../../core/services/application.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { RentalApplicationDto, RentalApplicationStatus } from '../../models/api.models';
import { applicationStatusLabel, statusClass } from '../../shared/status-labels';
import { ActionDialogComponent } from '../../shared/action-dialog.component';

type ApplicationDecision = 'shortlist' | 'accept' | 'reject';
interface PendingDecision { application: RentalApplicationDto; action: ApplicationDecision; }

@Component({
  selector: 'app-property-applications',
  standalone: true,
  imports: [DatePipe, RouterLink, ActionDialogComponent],
  template: `
    <a class="back-link" routerLink="/owner/properties">← Back to properties</a>
    <header class="page-header">
      <div><span class="eyebrow">Applicant review</span><h1>Property applications</h1><p>Compare applications, continue each conversation and invite one verified tenant to confirm a tenancy.</p></div>
      <a class="button secondary" routerLink="/messages">Open messages</a>
    </header>

    <section class="notice-card info-notice">
      <div class="notice-icon">i</div>
      <div><strong>Acceptance creates an invitation, not an active tenancy</strong><p>The property becomes reserved when you accept an application. It becomes occupied only after the selected tenant confirms.</p></div>
    </section>

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading applications…</p></div>
    } @else if (applications().length === 0) {
      <section class="empty-state"><span aria-hidden="true">A</span><h2>No applications yet</h2><p>Applications will appear here after verified tenants apply.</p></section>
    } @else {
      <section class="card-list">
        @for (application of applications(); track application.id) {
          <article class="panel applicant-card">
            <div class="applicant-heading">
              <div class="avatar large">{{ initials(application.tenantDisplayName) }}</div>
              <div>
                <span class="eyebrow">Tenant applicant</span>
                <h2>{{ application.tenantDisplayName }}</h2>
                <a [routerLink]="['/reputation']" [queryParams]="{ code: application.tenantProfileCode }">View {{ application.tenantProfileCode }} reputation →</a>
              </div>
              <span [class]="badgeClass(application.status)">{{ label(application.status) }}</span>
            </div>

            <blockquote>{{ application.message }}</blockquote>

            <div class="application-meta">
              <div><span>Preferred move-in</span><strong>{{ application.expectedMoveInDate | date:'mediumDate' }}</strong></div>
              <div><span>Preferred lease end</span><strong>{{ application.expectedMoveOutDate ? (application.expectedMoveOutDate | date:'mediumDate') : 'Not specified' }}</strong></div>
              <div><span>Occupants</span><strong>{{ application.occupantCount }}</strong></div>
              <div><span>Submitted</span><strong>{{ application.createdAtUtc | date:'mediumDate' }}</strong></div>
            </div>

            <div class="card-actions">
              <a class="button ghost" routerLink="/messages" [queryParams]="application.conversationId ? { conversation: application.conversationId } : null">Message applicant</a>
              @if (canDecide(application.status)) {
                <button class="button secondary" type="button" [disabled]="decisionLoading()" (click)="openDecision(application, 'shortlist')">Shortlist</button>
                <button class="button danger" type="button" [disabled]="decisionLoading()" (click)="openDecision(application, 'reject')">Reject</button>
                <button class="button primary" type="button" [disabled]="decisionLoading()" (click)="openDecision(application, 'accept')">Accept and invite</button>
              }
              @if (application.tenancyId) { <a class="button primary" routerLink="/tenancies">View tenancy invitation</a> }
            </div>
          </article>
        }
      </section>
    }

    <app-action-dialog
      [open]="!!pendingDecision()"
      [eyebrow]="decisionEyebrow()"
      [title]="decisionTitle()"
      [message]="decisionMessage()"
      [inputLabel]="decisionInputLabel()"
      [inputPlaceholder]="decisionInputPlaceholder()"
      [inputRequired]="pendingDecision()?.action === 'reject'"
      [confirmLabel]="decisionConfirmLabel()"
      [tone]="pendingDecision()?.action === 'reject' ? 'danger' : 'primary'"
      [busy]="decisionLoading()"
      [errorMessage]="decisionError()"
      (cancelled)="closeDecision()"
      (confirmed)="confirmDecision($event)" />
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
  readonly decisionLoading = signal(false);
  readonly decisionError = signal('');
  readonly error = signal('');
  readonly pendingDecision = signal<PendingDecision | null>(null);

  constructor() { this.load(); }

  label(status: RentalApplicationStatus): string { return applicationStatusLabel[status]; }
  badgeClass(status: RentalApplicationStatus): string { return statusClass(applicationStatusLabel[status]); }
  initials(name: string): string { return name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'T'; }
  canDecide(status: RentalApplicationStatus): boolean { return status === RentalApplicationStatus.Submitted || status === RentalApplicationStatus.Shortlisted; }

  openDecision(application: RentalApplicationDto, action: ApplicationDecision): void {
    this.decisionError.set('');
    this.pendingDecision.set({ application, action });
  }

  closeDecision(): void {
    if (this.decisionLoading()) return;
    this.decisionError.set('');
    this.pendingDecision.set(null);
  }

  decisionEyebrow(): string {
    const action = this.pendingDecision()?.action;
    return action === 'accept' ? 'Tenancy invitation' : action === 'reject' ? 'Close application' : 'Applicant shortlist';
  }

  decisionTitle(): string {
    const decision = this.pendingDecision();
    if (!decision) return '';
    if (decision.action === 'accept') return `Invite ${decision.application.tenantDisplayName} to confirm the tenancy?`;
    if (decision.action === 'reject') return `Reject ${decision.application.tenantDisplayName}'s application?`;
    return `Shortlist ${decision.application.tenantDisplayName}?`;
  }

  decisionMessage(): string {
    const action = this.pendingDecision()?.action;
    if (action === 'accept') return 'This reserves the property for this applicant. The tenancy becomes active only after the tenant confirms the invitation.';
    if (action === 'reject') return 'The application will be closed. Provide a clear, respectful reason that helps the applicant understand the decision.';
    return 'Shortlisting keeps the application active and signals that you would like to continue the discussion.';
  }

  decisionInputLabel(): string {
    return this.pendingDecision()?.action === 'reject' ? 'Reason for rejection' : 'Note to applicant (optional)';
  }

  decisionInputPlaceholder(): string {
    const action = this.pendingDecision()?.action;
    if (action === 'reject') return 'For example: property requirements did not match the application';
    if (action === 'accept') return 'Add any important next-step information';
    return 'Add a short note about the next step';
  }

  decisionConfirmLabel(): string {
    const action = this.pendingDecision()?.action;
    return action === 'accept' ? 'Send invitation' : action === 'reject' ? 'Reject application' : 'Shortlist applicant';
  }

  confirmDecision(note: string): void {
    const decision = this.pendingDecision();
    if (!decision || this.decisionLoading()) return;
    const reason = note || null;
    const request$ = decision.action === 'shortlist'
      ? this.service.shortlist(decision.application.id, reason)
      : decision.action === 'accept'
        ? this.service.accept(decision.application.id, reason)
        : this.service.reject(decision.application.id, reason);

    this.decisionLoading.set(true);
    this.decisionError.set('');
    request$.pipe(finalize(() => this.decisionLoading.set(false))).subscribe({
      next: () => {
        this.decisionError.set('');
        this.pendingDecision.set(null);
        this.load(false);
      },
      error: (error: unknown) => this.decisionError.set(this.errors.getMessage(error))
    });
  }

  private load(showLoading = true): void {
    if (showLoading) this.loading.set(true);
    this.service.getForProperty(this.propertyId, 1, 100).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (result) => { this.error.set(''); this.applications.set(result.items); },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }
}
