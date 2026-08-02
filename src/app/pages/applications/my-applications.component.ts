import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ApplicationService } from '../../core/services/application.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { RentalApplicationDto, RentalApplicationStatus } from '../../models/api.models';
import { applicationStatusLabel, statusClass } from '../../shared/status-labels';

@Component({
  selector: 'app-my-applications',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <header class="page-header"><div><span class="eyebrow">Tenant activity</span><h1>My applications</h1><p>Track every property application and withdraw open requests when needed.</p></div><a class="button primary" routerLink="/properties/search">Find another home</a></header>
    @if (error()) { <div class="alert error">{{ error() }}</div> }
    @if (loading()) { <div class="loading-state"><span class="spinner"></span><p>Loading applications…</p></div> }
    @else if (applications().length === 0) { <section class="empty-state"><span>✉</span><h2>No applications yet</h2><p>Browse published properties and submit your first application.</p><a class="button primary" routerLink="/properties/search">Search properties</a></section> }
    @else {
      <section class="card-list">
        @for (application of applications(); track application.id) {
          <article class="panel application-card">
            <div class="application-main"><div><span class="eyebrow">Applied {{ application.createdAtUtc | date:'mediumDate' }}</span><h2>{{ application.propertyTitle }}</h2><p>{{ application.message }}</p></div><span [class]="badgeClass(application.status)">{{ label(application.status) }}</span></div>
            <div class="application-meta"><div><span>Expected move-in</span><strong>{{ application.expectedMoveInDate | date:'mediumDate' }}</strong></div><div><span>Expected move-out</span><strong>{{ application.expectedMoveOutDate ? (application.expectedMoveOutDate | date:'mediumDate') : 'Open-ended' }}</strong></div><div><span>Occupants</span><strong>{{ application.occupantCount }}</strong></div></div>
            <div class="card-actions"><a class="button secondary" [routerLink]="['/properties', application.propertyId]">View property</a>@if (canWithdraw(application.status)) { <button class="button danger" type="button" (click)="withdraw(application)">Withdraw application</button> }@if (application.tenancyId) { <a class="button primary" routerLink="/tenancies">View tenancy</a> }</div>
          </article>
        }
      </section>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MyApplicationsComponent {
  private readonly service = inject(ApplicationService);
  private readonly errors = inject(ErrorMessageService);
  readonly applications = signal<RentalApplicationDto[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  constructor() { this.load(); }
  label(status: RentalApplicationStatus): string { return applicationStatusLabel[status]; }
  badgeClass(status: RentalApplicationStatus): string { return statusClass(applicationStatusLabel[status]); }
  canWithdraw(status: RentalApplicationStatus): boolean { return status === RentalApplicationStatus.Submitted || status === RentalApplicationStatus.Shortlisted; }
  withdraw(application: RentalApplicationDto): void {
    if (!confirm(`Withdraw your application for "${application.propertyTitle}"?`)) return;
    this.service.withdraw(application.id).subscribe({ next: () => this.load(), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) });
  }
  private load(): void { this.loading.set(true); this.service.getMine().pipe(finalize(() => this.loading.set(false))).subscribe({ next: (result) => this.applications.set(result.items), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) }); }
}
