import { CurrencyPipe, DatePipe, LowerCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, Observable } from 'rxjs';
import { TenancyService } from '../../core/services/tenancy.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { AuthService } from '../../core/services/auth.service';
import { TenancyDto, TenancyStatus } from '../../models/api.models';
import { statusClass, tenancyStatusLabel } from '../../shared/status-labels';
import { ActionDialogComponent, ActionDialogTone } from '../../shared/action-dialog.component';

type TenancyAction = 'confirm' | 'activate' | 'cancel' | 'cancelEndRequest' | 'confirmEnd' | 'completeEnd';
interface PendingTenancyAction { tenancy: TenancyDto; action: TenancyAction; }

@Component({
  selector: 'app-tenancies',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, LowerCasePipe, ReactiveFormsModule, RouterLink, ActionDialogComponent],
  template: `
    <header class="page-header">
      <div>
        <span class="eyebrow">Rental relationship records</span>
        <h1>My tenancies</h1>
        <p>The preferred lease end is only a planning date. A tenancy ends after a move-out request is approved and the final handover is completed.</p>
      </div>
      <a class="button secondary" routerLink="/messages">Open messages</a>
    </header>

    <section class="notice-card info-notice tenancy-logic-note">
      <div class="notice-icon">i</div>
      <div><strong>Dates follow the actual handover</strong><p>A future move-in remains reserved until the owner records key handover. For move-out, both parties approve the date and the owner closes the tenancy after possession is returned.</p></div>
    </section>

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (success()) { <div class="alert success" role="status">{{ success() }}</div> }

    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading tenancies…</p></div>
    } @else if (tenancies().length === 0) {
      <section class="empty-state"><span aria-hidden="true">T</span><h2>No tenancy records yet</h2><p>A tenancy invitation appears here after an owner accepts a verified rental application.</p></section>
    } @else {
      <section class="card-list">
        @for (tenancy of tenancies(); track tenancy.id) {
          <article class="panel tenancy-card">
            <div class="tenancy-heading">
              <div>
                <span class="eyebrow">Created {{ tenancy.createdAtUtc | date:'mediumDate' }}</span>
                <h2>{{ tenancy.propertyTitle }}</h2>
                <p>You are the {{ roleFor(tenancy) | lowercase }} · Move-in {{ tenancy.startDate | date:'mediumDate' }}</p>
              </div>
              <span [class]="badgeClass(tenancy.status)">{{ label(tenancy.status) }}</span>
            </div>

            <div class="date-summary">
              <div><span>Move-in date</span><strong>{{ tenancy.startDate | date:'mediumDate' }}</strong></div>
              <div><span>Preferred lease end</span><strong>{{ tenancy.expectedEndDate ? (tenancy.expectedEndDate | date:'mediumDate') : 'Not specified' }}</strong><small>Planning reference only</small></div>
              <div><span>Completed move-out</span><strong>{{ tenancy.actualEndDate ? (tenancy.actualEndDate | date:'mediumDate') : 'Not completed' }}</strong></div>
            </div>

            <div class="application-meta">
              <div><span>Agreed monthly rent</span><strong>{{ tenancy.agreedMonthlyRent | currency:'INR':'symbol':'1.0-0' }}</strong></div>
              <div><span>Agreed security deposit</span><strong>{{ tenancy.agreedSecurityDeposit | currency:'INR':'symbol':'1.0-0' }}</strong></div>
              <div><span>Your role</span><strong>{{ roleFor(tenancy) }}</strong></div>
              <div><span>Property availability</span><strong>{{ propertyStateText(tenancy) }}</strong></div>
            </div>

            @if (tenancy.status === TenancyStatus.PendingTenantConfirmation) {
              <div class="workflow-note">
                <strong>Waiting for tenant confirmation.</strong>
                The property is reserved for the selected tenant. Confirmation made before the move-in date creates a scheduled tenancy; occupancy begins only after handover is recorded.
              </div>
            }

            @if (tenancy.status === TenancyStatus.Scheduled) {
              <section class="tenancy-end-panel move-in-panel">
                <h3>Move-in scheduled</h3>
                <p>The tenant accepted the tenancy. The property remains reserved until the owner records key and possession handover on or after {{ tenancy.startDate | date:'fullDate' }}.</p>
                @if (tenancy.startDate > today()) {
                  <small>Move-in recording becomes available on {{ tenancy.startDate | date:'mediumDate' }}.</small>
                } @else if (isTenant(tenancy)) {
                  <small>Waiting for the owner to record the move-in handover.</small>
                }
              </section>
            }

            @if (tenancy.status === TenancyStatus.EndRequested) {
              <section class="tenancy-end-panel">
                <h3>Move-out request awaiting approval</h3>
                <p>{{ requestOwnerText(tenancy) }}</p>
                <div class="request-summary">
                  <div><span>Proposed move-out</span><strong>{{ tenancy.requestedEndDate | date:'fullDate' }}</strong></div>
                  <div><span>Reason</span><strong>{{ tenancy.endRequestReason }}</strong></div>
                </div>
              </section>
            }

            @if (tenancy.status === TenancyStatus.EndScheduled) {
              <section class="tenancy-end-panel approved-end-panel">
                <h3>Move-out date agreed</h3>
                <p>Both parties agreed to {{ tenancy.requestedEndDate | date:'fullDate' }}. The tenancy remains active in the records until final handover is completed on or after that date.</p>
                @if (!canComplete(tenancy)) {
                  <small>Completion becomes available on {{ tenancy.requestedEndDate | date:'mediumDate' }}.</small>
                }
              </section>
            }

            @if (tenancy.status === TenancyStatus.Active && endingTenancyId() === tenancy.id) {
              <section class="tenancy-end-panel">
                <h3>Propose a move-out date</h3>
                <p>Choose the intended handover date and explain the reason. The other party must approve the request.</p>
                <form class="tenancy-end-form" [formGroup]="endForm" (ngSubmit)="submitEndRequest(tenancy)" novalidate>
                  <label class="field">
                    <span>Proposed move-out date</span>
                    <input type="date" formControlName="requestedEndDate" [min]="minimumEndDate(tenancy)">
                  </label>
                  <label class="field">
                    <span>Reason</span>
                    <input maxlength="500" formControlName="reason" placeholder="For example: relocating after the notice period">
                    <small class="form-hint">{{ endForm.controls.reason.value.length }}/500 characters</small>
                  </label>
                  <div class="tenancy-end-form-actions">
                    <button class="button ghost" type="button" (click)="closeEndForm()">Cancel</button>
                    <button class="button primary" type="submit" [disabled]="actionLoading() || endForm.invalid">Send request</button>
                  </div>
                </form>
              </section>
            }

            <div class="card-actions">
              <a class="button ghost" routerLink="/messages" [queryParams]="tenancy.conversationId ? { conversation: tenancy.conversationId } : null">Message {{ roleFor(tenancy) === 'Owner' ? 'tenant' : 'owner' }}</a>

              @if (tenancy.status === TenancyStatus.PendingTenantConfirmation && isTenant(tenancy)) {
                <button class="button primary" type="button" [disabled]="actionLoading()" (click)="openAction(tenancy, 'confirm')">Confirm tenancy</button>
              }
              @if (tenancy.status === TenancyStatus.PendingTenantConfirmation) {
                <button class="button danger" type="button" [disabled]="actionLoading()" (click)="openAction(tenancy, 'cancel')">{{ isTenant(tenancy) ? 'Decline invitation' : 'Cancel invitation' }}</button>
              }
              @if (tenancy.status === TenancyStatus.Scheduled && !isTenant(tenancy) && tenancy.startDate <= today()) {
                <button class="button primary" type="button" [disabled]="actionLoading()" (click)="openAction(tenancy, 'activate')">Record move-in handover</button>
              }
              @if (tenancy.status === TenancyStatus.Scheduled) {
                <button class="button danger" type="button" [disabled]="actionLoading()" (click)="openAction(tenancy, 'cancel')">Cancel before move-in</button>
              }
              @if (tenancy.status === TenancyStatus.Active) {
                <button class="button secondary" type="button" (click)="openEndForm(tenancy)">Request move-out</button>
              }
              @if (tenancy.status === TenancyStatus.EndRequested && isEndRequester(tenancy)) {
                <button class="button ghost" type="button" [disabled]="actionLoading()" (click)="openAction(tenancy, 'cancelEndRequest')">Withdraw request</button>
              }
              @if (tenancy.status === TenancyStatus.EndRequested && !isEndRequester(tenancy)) {
                <button class="button primary" type="button" [disabled]="actionLoading()" (click)="openAction(tenancy, 'confirmEnd')">Approve move-out date</button>
              }
              @if (tenancy.status === TenancyStatus.EndScheduled && canComplete(tenancy)) {
                <button class="button primary" type="button" [disabled]="actionLoading()" (click)="openAction(tenancy, 'completeEnd')">Complete final handover</button>
              } @else if (tenancy.status === TenancyStatus.EndScheduled && isTenant(tenancy) && tenancy.requestedEndDate && tenancy.requestedEndDate <= today()) {
                <span class="muted">Waiting for the owner to record the final handover.</span>
              }
              @if (tenancy.status === TenancyStatus.Ended && !tenancy.hasReviewed) {
                <a class="button primary" [routerLink]="['/reviews/new', tenancy.id]">Write a review</a>
              } @else if (tenancy.status === TenancyStatus.Ended && tenancy.hasReviewed) {
                <span class="badge success">Review published</span>
              }
            </div>
          </article>
        }
      </section>
    }

    <app-action-dialog
      [open]="!!pendingAction()"
      [eyebrow]="actionEyebrow()"
      [title]="actionTitle()"
      [message]="actionMessage()"
      [confirmLabel]="actionConfirmLabel()"
      [tone]="actionTone()"
      [busy]="actionLoading()"
      (cancelled)="pendingAction.set(null)"
      (confirmed)="confirmAction()" />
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
  readonly pendingAction = signal<PendingTenancyAction | null>(null);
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
    if ([TenancyStatus.PendingTenantConfirmation, TenancyStatus.Scheduled].includes(tenancy.status)) return 'Reserved';
    if ([TenancyStatus.Active, TenancyStatus.EndRequested, TenancyStatus.EndScheduled].includes(tenancy.status)) return 'Occupied';
    if (tenancy.status === TenancyStatus.Cancelled || tenancy.status === TenancyStatus.Ended) return 'Available';
    return 'Not available';
  }
  isEndRequester(tenancy: TenancyDto): boolean { return tenancy.endRequestedByUserId === this.auth.userId(); }
  canComplete(tenancy: TenancyDto): boolean {
    return !this.isTenant(tenancy) && !!tenancy.requestedEndDate && tenancy.requestedEndDate <= this.today();
  }
  minimumEndDate(tenancy: TenancyDto): string { return tenancy.startDate > this.today() ? tenancy.startDate : this.today(); }
  requestOwnerText(tenancy: TenancyDto): string {
    return this.isEndRequester(tenancy)
      ? 'You proposed this date. The other party must approve it before the final handover can be completed.'
      : `The ${this.isTenant(tenancy) ? 'owner' : 'tenant'} proposed this date. Approve it only after checking the agreed notice period and handover plan.`;
  }

  openEndForm(tenancy: TenancyDto): void {
    this.endingTenancyId.set(tenancy.id);
    this.error.set('');
    this.success.set('');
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
      this.error.set('Enter a valid move-out date and reason.');
      return;
    }

    const raw = this.endForm.getRawValue();
    const request = { requestedEndDate: raw.requestedEndDate, reason: raw.reason.trim() };
    if (!request.reason) {
      this.error.set('Enter a reason for the move-out request.');
      return;
    }
    if (request.requestedEndDate < this.minimumEndDate(tenancy)) {
      this.error.set('Move-out date cannot be before today or the tenancy start date.');
      return;
    }

    this.runAction(this.service.requestEnd(tenancy.id, request), 'Move-out request sent for approval.');
  }

  openAction(tenancy: TenancyDto, action: TenancyAction): void {
    this.pendingAction.set({ tenancy, action });
  }

  actionEyebrow(): string {
    const action = this.pendingAction()?.action;
    if (action === 'confirm') return 'Tenancy confirmation';
    if (action === 'activate') return 'Move-in handover';
    if (action === 'confirmEnd') return 'Move-out approval';
    if (action === 'completeEnd') return 'Final handover';
    return 'Confirm action';
  }

  actionTitle(): string {
    const pending = this.pendingAction();
    if (!pending) return '';
    const { tenancy, action } = pending;
    if (action === 'confirm') return `Confirm the tenancy for “${tenancy.propertyTitle}”?`;
    if (action === 'activate') return `Record move-in handover for “${tenancy.propertyTitle}”?`;
    if (action === 'cancel') {
      if (tenancy.status === TenancyStatus.Scheduled) return 'Cancel this tenancy before move-in?';
      return isTenantFor(this.auth.userId(), tenancy) ? 'Decline this tenancy invitation?' : 'Cancel this tenancy invitation?';
    }
    if (action === 'cancelEndRequest') return 'Withdraw the move-out request?';
    if (action === 'confirmEnd') return `Approve move-out on ${tenancy.requestedEndDate ?? 'the proposed date'}?`;
    return 'Complete the move-out and close this tenancy?';
  }

  actionMessage(): string {
    const pending = this.pendingAction();
    if (!pending) return '';
    const { tenancy, action } = pending;
    if (action === 'confirm') {
      return tenancy.startDate === this.today()
        ? 'The tenancy will become active immediately because the move-in date is today.'
        : `The property will remain reserved until the owner records handover on or after ${tenancy.startDate}.`;
    }
    if (action === 'activate') return 'Use this only after keys and possession have been handed to the tenant. The property will become occupied and the tenancy will become active.';
    if (action === 'cancel') return tenancy.status === TenancyStatus.Scheduled
      ? 'The confirmed pre-move-in tenancy will be cancelled and the property will become available again.'
      : 'The invitation will close and the property will become available again.';
    if (action === 'cancelEndRequest') return 'The tenancy will return to active status and the proposed move-out date will be cleared.';
    if (action === 'confirmEnd') return 'This approves the date only. The tenancy remains open until final handover is completed on or after that date.';
    return 'Complete this only after possession, keys and the final condition handover are finished. Both parties can publish one review after closure.';
  }

  actionConfirmLabel(): string {
    const action = this.pendingAction()?.action;
    if (action === 'confirm') return 'Confirm tenancy';
    if (action === 'activate') return 'Record handover';
    if (action === 'cancel') return this.pendingAction()?.tenancy.status === TenancyStatus.Scheduled ? 'Cancel tenancy' : 'Close invitation';
    if (action === 'cancelEndRequest') return 'Withdraw request';
    if (action === 'confirmEnd') return 'Approve date';
    return 'Complete final handover';
  }

  actionTone(): ActionDialogTone {
    return this.pendingAction()?.action === 'cancel' ? 'danger' : 'primary';
  }

  confirmAction(): void {
    const pending = this.pendingAction();
    if (!pending) return;
    const { tenancy, action } = pending;
    const request$ = action === 'confirm'
      ? this.service.confirm(tenancy.id)
      : action === 'activate'
        ? this.service.activate(tenancy.id)
        : action === 'cancel'
          ? this.service.cancelPending(tenancy.id)
          : action === 'cancelEndRequest'
            ? this.service.cancelEndRequest(tenancy.id)
            : action === 'confirmEnd'
              ? this.service.confirmEnd(tenancy.id)
              : this.service.completeEnd(tenancy.id);

    const messages: Record<TenancyAction, string> = {
      confirm: tenancy.startDate === this.today()
        ? 'Tenancy confirmed and activated.'
        : 'Tenancy confirmed. The property remains reserved until move-in handover.',
      activate: 'Move-in handover recorded. The tenancy is now active.',
      cancel: tenancy.status === TenancyStatus.Scheduled ? 'Pre-move-in tenancy cancelled.' : 'Tenancy invitation closed.',
      cancelEndRequest: 'Move-out request withdrawn.',
      confirmEnd: 'Move-out date approved. The owner can close the tenancy after the agreed handover date.',
      completeEnd: 'Final handover completed. The tenancy is closed and both parties can now publish a review.'
    };
    this.pendingAction.set(null);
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
    this.service.getMine(1, 100).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (result) => {
        this.error.set('');
        this.tenancies.set(result.items);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  today(): string {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 10);
  }
}

function isTenantFor(userId: string, tenancy: TenancyDto): boolean {
  return tenancy.tenantUserId === userId;
}
