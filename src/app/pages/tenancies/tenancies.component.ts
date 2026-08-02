import { CurrencyPipe, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, Observable } from 'rxjs';
import { TenancyService } from '../../core/services/tenancy.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { AuthService } from '../../core/services/auth.service';
import { TenancyDto, TenancyStatus } from '../../models/api.models';
import { statusClass, tenancyStatusLabel } from '../../shared/status-labels';

@Component({
  selector: 'app-tenancies',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule, RouterLink],
  template: `
    <header class="page-header">
      <div>
        <span class="eyebrow">Verified rental relationships</span>
        <h1>My tenancies</h1>
        <p>The planned lease end is a reference date. A tenancy closes only after one party requests a move-out date and the other party approves it.</p>
      </div>
      <a class="button secondary" routerLink="/messages">Open messages</a>
    </header>

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (success()) { <div class="alert success" role="status">{{ success() }}</div> }

    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading tenancies…</p></div>
    } @else if (tenancies().length === 0) {
      <section class="empty-state"><span>⌂</span><h2>No tenancies yet</h2><p>A tenancy appears after an owner accepts a rental application.</p></section>
    } @else {
      <section class="card-list">
        @for (tenancy of tenancies(); track tenancy.id) {
          <article class="panel tenancy-card">
            <div class="tenancy-heading">
              <div>
                <span class="eyebrow">Created {{ tenancy.createdAtUtc | date:'mediumDate' }}</span>
                <h2>{{ tenancy.propertyTitle }}</h2>
                <p>{{ roleFor(tenancy) }} tenancy · {{ tenancy.startDate | date:'mediumDate' }}</p>
              </div>
              <span [class]="badgeClass(tenancy.status)">{{ label(tenancy.status) }}</span>
            </div>

            <div class="date-summary">
              <div><span>Move-in date</span><strong>{{ tenancy.startDate | date:'mediumDate' }}</strong></div>
              <div><span>Planned lease end</span><strong>{{ tenancy.expectedEndDate ? (tenancy.expectedEndDate | date:'mediumDate') : 'Open-ended' }}</strong></div>
              <div><span>Actual move-out</span><strong>{{ tenancy.actualEndDate ? (tenancy.actualEndDate | date:'mediumDate') : 'Not completed' }}</strong></div>
            </div>

            <div class="application-meta">
              <div><span>Agreed rent</span><strong>{{ tenancy.agreedMonthlyRent | currency:'INR':'symbol':'1.0-0' }}/month</strong></div>
              <div><span>Security deposit</span><strong>{{ tenancy.agreedSecurityDeposit | currency:'INR':'symbol':'1.0-0' }}</strong></div>
              <div><span>Your role</span><strong>{{ roleFor(tenancy) }}</strong></div>
              <div><span>Property status</span><strong>{{ propertyStateText(tenancy) }}</strong></div>
            </div>

            @if (tenancy.status === TenancyStatus.PendingTenantConfirmation) {
              <div class="workflow-note">
                <strong>Waiting for tenant confirmation.</strong>
                The property is reserved, but it becomes occupied only after the selected tenant confirms. The move-in date must not have passed.
              </div>
            }

            @if (tenancy.status === TenancyStatus.EndRequested) {
              <section class="tenancy-end-panel">
                <h3>Move-out approval required</h3>
                <p>{{ requestOwnerText(tenancy) }}</p>
                <div class="request-summary">
                  <div><span>Requested move-out</span><strong>{{ tenancy.requestedEndDate | date:'fullDate' }}</strong></div>
                  <div><span>Reason</span><strong>{{ tenancy.endRequestReason }}</strong></div>
                </div>
              </section>
            }

            @if (tenancy.status === TenancyStatus.EndScheduled) {
              <section class="tenancy-end-panel">
                <h3>Move-out approved</h3>
                <p>Both parties approved {{ tenancy.requestedEndDate | date:'fullDate' }}. The property stays occupied until closure is completed on or after that date.</p>
              </section>
            }

            @if (tenancy.status === TenancyStatus.Active && endingTenancyId() === tenancy.id) {
              <section class="tenancy-end-panel">
                <h3>Request tenancy closure</h3>
                <p>Choose the actual proposed move-out date. The other party must approve before the tenancy can end.</p>
                <form class="tenancy-end-form" [formGroup]="endForm" (ngSubmit)="submitEndRequest(tenancy)">
                  <label class="field">
                    <span>Proposed move-out date</span>
                    <input type="date" formControlName="requestedEndDate" [min]="minimumEndDate(tenancy)">
                  </label>
                  <label class="field">
                    <span>Reason</span>
                    <input maxlength="500" formControlName="reason" placeholder="For example: lease completed or relocating">
                  </label>
                  <button class="button primary" type="submit" [disabled]="actionLoading() || endForm.invalid">Send request</button>
                </form>
                <button class="text-button" type="button" (click)="closeEndForm()">Cancel</button>
              </section>
            }

            <div class="card-actions">
              <a class="button ghost" routerLink="/messages" [queryParams]="tenancy.conversationId ? { conversation: tenancy.conversationId } : null">Message {{ roleFor(tenancy) === 'Owner' ? 'tenant' : 'owner' }}</a>

              @if (tenancy.status === TenancyStatus.PendingTenantConfirmation && isTenant(tenancy)) {
                <button class="button primary" type="button" [disabled]="actionLoading()" (click)="perform(tenancy, 'confirm')">Confirm tenancy</button>
              }
              @if (tenancy.status === TenancyStatus.PendingTenantConfirmation) {
                <button class="button danger" type="button" [disabled]="actionLoading()" (click)="perform(tenancy, 'cancel')">
                  {{ isTenant(tenancy) ? 'Decline invitation' : 'Cancel invitation' }}
                </button>
              }
              @if (tenancy.status === TenancyStatus.Active) {
                <button class="button secondary" type="button" (click)="openEndForm(tenancy)">Request move-out</button>
              }
              @if (tenancy.status === TenancyStatus.EndRequested && isEndRequester(tenancy)) {
                <button class="button ghost" type="button" [disabled]="actionLoading()" (click)="perform(tenancy, 'cancelEndRequest')">Withdraw request</button>
              }
              @if (tenancy.status === TenancyStatus.EndRequested && !isEndRequester(tenancy)) {
                <button class="button primary" type="button" [disabled]="actionLoading()" (click)="perform(tenancy, 'confirmEnd')">Approve move-out</button>
              }
              @if (tenancy.status === TenancyStatus.EndScheduled && canComplete(tenancy)) {
                <button class="button primary" type="button" [disabled]="actionLoading()" (click)="perform(tenancy, 'completeEnd')">Complete tenancy</button>
              }
              @if (tenancy.status === TenancyStatus.Ended) {
                <a class="button primary" [routerLink]="['/reviews/new', tenancy.id]">Write review</a>
              }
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
  private readonly fb = inject(FormBuilder);

  readonly TenancyStatus = TenancyStatus;
  readonly tenancies = signal<TenancyDto[]>([]);
  readonly loading = signal(true);
  readonly actionLoading = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly endingTenancyId = signal<string | null>(null);
  readonly endForm = this.fb.nonNullable.group({
    requestedEndDate: ['', Validators.required],
    reason: ['', [Validators.required, Validators.maxLength(500)]]
  });

  constructor() { this.load(); }

  label(status: TenancyStatus): string { return tenancyStatusLabel[status]; }
  badgeClass(status: TenancyStatus): string { return statusClass(tenancyStatusLabel[status]); }
  isTenant(tenancy: TenancyDto): boolean { return tenancy.tenantUserId === this.auth.userId(); }
  roleFor(tenancy: TenancyDto): 'Owner' | 'Tenant' { return this.isTenant(tenancy) ? 'Tenant' : 'Owner'; }
  propertyStateText(tenancy: TenancyDto): string {
    if (tenancy.status === TenancyStatus.PendingTenantConfirmation) return 'Reserved until tenant confirmation';
    if (tenancy.status === TenancyStatus.Active || tenancy.status === TenancyStatus.EndRequested || tenancy.status === TenancyStatus.EndScheduled) return 'Occupied';
    return 'Available after closure/cancellation';
  }
  isEndRequester(tenancy: TenancyDto): boolean { return tenancy.endRequestedByUserId === this.auth.userId(); }
  canComplete(tenancy: TenancyDto): boolean {
    return !!tenancy.requestedEndDate && tenancy.requestedEndDate <= this.today();
  }
  minimumEndDate(tenancy: TenancyDto): string {
    return tenancy.startDate > this.today() ? tenancy.startDate : this.today();
  }
  requestOwnerText(tenancy: TenancyDto): string {
    return this.isEndRequester(tenancy)
      ? 'You requested this move-out. The other party must approve it before closure.'
      : `The ${this.isTenant(tenancy) ? 'owner' : 'tenant'} requested this move-out. Review the date and reason before approving.`;
  }

  openEndForm(tenancy: TenancyDto): void {
    this.endingTenancyId.set(tenancy.id);
    this.endForm.reset({
      requestedEndDate: tenancy.expectedEndDate && tenancy.expectedEndDate >= this.minimumEndDate(tenancy)
        ? tenancy.expectedEndDate
        : this.minimumEndDate(tenancy),
      reason: ''
    });
  }

  closeEndForm(): void {
    this.endingTenancyId.set(null);
    this.endForm.reset({ requestedEndDate: '', reason: '' });
  }

  submitEndRequest(tenancy: TenancyDto): void {
    if (this.endForm.invalid) {
      this.endForm.markAllAsTouched();
      return;
    }
    const raw = this.endForm.getRawValue();
    const request = { ...raw, reason: raw.reason.trim() };
    if (!request.reason) {
      this.error.set('Enter a reason for the move-out request.');
      return;
    }
    if (request.requestedEndDate < this.minimumEndDate(tenancy)) {
      this.error.set('Move-out date cannot be before today or the tenancy start date.');
      return;
    }
    if (!confirm(`Request tenancy closure for ${request.requestedEndDate}?`)) return;
    this.runAction(this.service.requestEnd(tenancy.id, request), 'Move-out request sent for approval.');
  }

  perform(tenancy: TenancyDto, action: 'confirm' | 'cancel' | 'cancelEndRequest' | 'confirmEnd' | 'completeEnd'): void {
    const labels = {
      confirm: 'confirm this tenancy',
      cancel: 'cancel this pending tenancy',
      cancelEndRequest: 'withdraw the move-out request',
      confirmEnd: `approve move-out for ${tenancy.requestedEndDate ?? 'the requested date'}`,
      completeEnd: `complete the tenancy on ${tenancy.requestedEndDate ?? 'the approved date'}`
    };
    if (!confirm(`Are you sure you want to ${labels[action]}?`)) return;

    const request$ = action === 'confirm'
      ? this.service.confirm(tenancy.id)
      : action === 'cancel'
        ? this.service.cancelPending(tenancy.id)
        : action === 'cancelEndRequest'
          ? this.service.cancelEndRequest(tenancy.id)
          : action === 'confirmEnd'
            ? this.service.confirmEnd(tenancy.id)
            : this.service.completeEnd(tenancy.id);

    const messages = {
      confirm: 'Tenancy confirmed.',
      cancel: 'Pending tenancy cancelled.',
      cancelEndRequest: 'Move-out request withdrawn.',
      confirmEnd: tenancy.requestedEndDate && tenancy.requestedEndDate > this.today()
        ? 'Move-out approved and scheduled.'
        : 'Tenancy completed.',
      completeEnd: 'Tenancy completed. Reviews are now available.'
    };
    this.runAction(request$, messages[action]);
  }

  private runAction(request$: Observable<TenancyDto>, message: string): void {
    this.actionLoading.set(true);
    this.error.set('');
    this.success.set('');
    request$.pipe(finalize(() => this.actionLoading.set(false))).subscribe({
      next: () => {
        this.success.set(message);
        this.closeEndForm();
        this.load(false);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  private load(showLoading = true): void {
    if (showLoading) this.loading.set(true);
    this.service.getMine().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (result) => this.tenancies.set(result.items),
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  private today(): string {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}
