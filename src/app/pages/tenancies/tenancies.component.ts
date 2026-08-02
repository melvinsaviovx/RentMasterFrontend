import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { TenancyService } from '../../core/services/tenancy.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { AuthService } from '../../core/services/auth.service';
import { TenancyDto, TenancyStatus } from '../../models/api.models';
import { statusClass, tenancyStatusLabel } from '../../shared/status-labels';

@Component({
  selector: 'app-tenancies',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <header class="page-header"><div><span class="eyebrow">Verified relationships</span><h1>My tenancies</h1><p>Confirm accepted applications, manage tenancy closure and submit reviews after completion.</p></div></header>
    @if (error()) { <div class="alert error">{{ error() }}</div> }
    @if (loading()) { <div class="loading-state"><span class="spinner"></span><p>Loading tenancies…</p></div> }
    @else if (tenancies().length === 0) { <section class="empty-state"><span>⌂</span><h2>No tenancies yet</h2><p>A tenancy appears after an owner accepts a rental application.</p></section> }
    @else {
      <section class="card-list">
        @for (tenancy of tenancies(); track tenancy.id) {
          <article class="panel tenancy-card">
            <div class="tenancy-heading"><div><span class="eyebrow">Created {{ tenancy.createdAtUtc | date:'mediumDate' }}</span><h2>{{ tenancy.propertyTitle }}</h2><p>{{ tenancy.startDate | date:'mediumDate' }} — {{ tenancy.actualEndDate ? (tenancy.actualEndDate | date:'mediumDate') : (tenancy.expectedEndDate ? (tenancy.expectedEndDate | date:'mediumDate') : 'Open-ended') }}</p></div><span [class]="badgeClass(tenancy.status)">{{ label(tenancy.status) }}</span></div>
            <div class="application-meta"><div><span>Agreed rent</span><strong>{{ tenancy.agreedMonthlyRent | currency:'INR':'symbol':'1.0-0' }}/month</strong></div><div><span>Security deposit</span><strong>{{ tenancy.agreedSecurityDeposit | currency:'INR':'symbol':'1.0-0' }}</strong></div><div><span>Your role</span><strong>{{ auth.hasAnyRole(['Owner']) ? 'Owner' : 'Tenant' }}</strong></div></div>
            <div class="card-actions">
              @if (tenancy.status === TenancyStatus.PendingTenantConfirmation && auth.hasAnyRole(['Tenant'])) { <button class="button primary" type="button" (click)="perform(tenancy, 'confirm')">Confirm tenancy</button> }
              @if (tenancy.status === TenancyStatus.PendingTenantConfirmation) { <button class="button danger" type="button" (click)="perform(tenancy, 'cancel')">Cancel pending tenancy</button> }
              @if (tenancy.status === TenancyStatus.Active) { <button class="button secondary" type="button" (click)="perform(tenancy, 'requestEnd')">Request tenancy closure</button> }
              @if (tenancy.status === TenancyStatus.EndRequested) { <button class="button primary" type="button" (click)="perform(tenancy, 'confirmEnd')">Confirm tenancy closure</button> }
              @if (tenancy.status === TenancyStatus.Ended) { <a class="button primary" [routerLink]="['/reviews/new', tenancy.id]">Write review</a> }
            </div>
          </article>
        }
      </section>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TenanciesComponent {
  readonly auth = inject(AuthService);
  private readonly service = inject(TenancyService);
  private readonly errors = inject(ErrorMessageService);
  readonly TenancyStatus = TenancyStatus;
  readonly tenancies = signal<TenancyDto[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  constructor() { this.load(); }
  label(status: TenancyStatus): string { return tenancyStatusLabel[status]; }
  badgeClass(status: TenancyStatus): string { return statusClass(tenancyStatusLabel[status]); }

  perform(tenancy: TenancyDto, action: 'confirm' | 'cancel' | 'requestEnd' | 'confirmEnd'): void {
    const labels = { confirm: 'confirm this tenancy', cancel: 'cancel this pending tenancy', requestEnd: 'request tenancy closure', confirmEnd: 'confirm tenancy closure' };
    if (!confirm(`Are you sure you want to ${labels[action]}?`)) return;
    const request$ = action === 'confirm' ? this.service.confirm(tenancy.id) : action === 'cancel' ? this.service.cancelPending(tenancy.id) : action === 'requestEnd' ? this.service.requestEnd(tenancy.id) : this.service.confirmEnd(tenancy.id);
    request$.subscribe({ next: () => this.load(), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) });
  }
  private load(): void { this.loading.set(true); this.service.getMine().pipe(finalize(() => this.loading.set(false))).subscribe({ next: (result) => this.tenancies.set(result.items), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) }); }
}
