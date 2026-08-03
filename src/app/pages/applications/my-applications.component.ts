import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ApplicationService } from '../../core/services/application.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { RentalApplicationDto, RentalApplicationStatus } from '../../models/api.models';
import { applicationStatusLabel, statusClass } from '../../shared/status-labels';
import { ActionDialogComponent } from '../../shared/action-dialog.component';

@Component({
  selector: 'app-my-applications',
  standalone: true,
  imports: [DatePipe, RouterLink, ActionDialogComponent],
  template: `
    <header class="page-header">
      <div><span class="eyebrow">Rental applications</span><h1>My applications</h1><p>Track each application, continue its property conversation and act on tenancy invitations.</p></div>
      <a class="button primary" routerLink="/properties/search">Find a home</a>
    </header>

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading applications…</p></div>
    } @else if (applications().length === 0) {
      <section class="empty-state"><span aria-hidden="true">A</span><h2>No applications yet</h2><p>Browse available properties and submit an application when you find the right home.</p><a class="button primary" routerLink="/properties/search">Browse properties</a></section>
    } @else {
      <section class="card-list">
        @for (application of applications(); track application.id) {
          <article class="panel application-card">
            <div class="application-main">
              <div><span class="eyebrow">Submitted {{ application.createdAtUtc | date:'mediumDate' }}</span><h2>{{ application.propertyTitle }}</h2><p>{{ application.message }}</p></div>
              <span [class]="badgeClass(application.status)">{{ label(application.status) }}</span>
            </div>

            <div class="application-meta">
              <div><span>Preferred move-in</span><strong>{{ application.expectedMoveInDate | date:'mediumDate' }}</strong></div>
              <div><span>Preferred lease end</span><strong>{{ application.expectedMoveOutDate ? (application.expectedMoveOutDate | date:'mediumDate') : 'Not specified' }}</strong></div>
              <div><span>Occupants</span><strong>{{ application.occupantCount }}</strong></div>
              <div><span>Next step</span><strong>{{ nextStep(application) }}</strong></div>
            </div>

            @if (application.status === RentalApplicationStatus.Accepted && application.tenancyId) {
              <div class="notice-card warning-notice"><div class="notice-icon">!</div><div><strong>Your application was accepted</strong><p>The property is reserved for you. Review and confirm the tenancy invitation before the proposed move-in date.</p></div></div>
            }

            <div class="card-actions">
              <a class="button ghost" routerLink="/messages" [queryParams]="application.conversationId ? { conversation: application.conversationId } : null">Open conversation</a>
              <a class="button secondary" [routerLink]="['/properties', application.propertyId]">View property</a>
              @if (canWithdraw(application.status)) { <button class="button danger" type="button" (click)="applicationToWithdraw.set(application)">Withdraw</button> }
              @if (application.tenancyId) { <a class="button primary" routerLink="/tenancies">View tenancy</a> }
            </div>
          </article>
        }
      </section>
    }

    <app-action-dialog
      [open]="!!applicationToWithdraw()"
      eyebrow="Withdraw application"
      title="Withdraw this rental application?"
      [message]="withdrawMessage()"
      confirmLabel="Withdraw application"
      tone="danger"
      [busy]="withdrawing()"
      busyLabel="Withdrawing…"
      (cancelled)="applicationToWithdraw.set(null)"
      (confirmed)="confirmWithdraw()" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MyApplicationsComponent {
  private readonly service = inject(ApplicationService);
  private readonly errors = inject(ErrorMessageService);
  readonly RentalApplicationStatus = RentalApplicationStatus;
  readonly applications = signal<RentalApplicationDto[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly withdrawing = signal(false);
  readonly applicationToWithdraw = signal<RentalApplicationDto | null>(null);

  constructor() { this.load(); }

  label(status: RentalApplicationStatus): string { return applicationStatusLabel[status]; }
  badgeClass(status: RentalApplicationStatus): string { return statusClass(applicationStatusLabel[status]); }
  canWithdraw(status: RentalApplicationStatus): boolean { return status === RentalApplicationStatus.Submitted || status === RentalApplicationStatus.Shortlisted; }
  nextStep(application: RentalApplicationDto): string {
    if (application.status === RentalApplicationStatus.Submitted) return 'Awaiting owner review';
    if (application.status === RentalApplicationStatus.Shortlisted) return 'Continue the discussion';
    if (application.status === RentalApplicationStatus.Accepted && application.tenancyId) return 'Confirm tenancy invitation';
    if (application.status === RentalApplicationStatus.Rejected) return 'No further action';
    if (application.status === RentalApplicationStatus.Withdrawn) return 'Application withdrawn';
    return 'Application closed';
  }
  withdrawMessage(): string {
    const application = this.applicationToWithdraw();
    return application ? `Your application for “${application.propertyTitle}” will be closed. This action cannot be undone.` : '';
  }

  confirmWithdraw(): void {
    const application = this.applicationToWithdraw();
    if (!application || this.withdrawing()) return;
    this.error.set('');
    this.withdrawing.set(true);
    this.service.withdraw(application.id).pipe(finalize(() => this.withdrawing.set(false))).subscribe({
      next: () => {
        this.applicationToWithdraw.set(null);
        this.load(false);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  private load(showLoading = true): void {
    if (showLoading) this.loading.set(true);
    this.service.getMine(1, 100).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (result) => { this.error.set(''); this.applications.set(result.items); },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }
}
