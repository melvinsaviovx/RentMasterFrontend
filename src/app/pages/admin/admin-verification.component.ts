import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { finalize, forkJoin } from 'rxjs';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { VerificationService } from '../../core/services/verification.service';
import {
  IdentityDocumentType,
  PendingIdentityDocumentDto,
  VerifiedIdentityDocumentDto,
  VerifiedIdentityUserDto
} from '../../models/api.models';
import { documentTypeLabel } from '../../shared/status-labels';

type VerificationTab = 'pending' | 'verified';

interface DocumentView {
  id: string;
  fullName: string;
  email: string;
  documentType: IdentityDocumentType;
  documentNumber: string;
  originalFileName: string;
  contentType: string;
  submittedAtUtc: string;
  canDecide: boolean;
}

@Component({
  selector: 'app-admin-verification',
  standalone: true,
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule],
  template: `
    <header class="page-header">
      <div>
        <span class="eyebrow">Identity verification</span>
        <h1>Identity review centre</h1>
        <p>Review new identity documents and view every user whose identity has already been approved.</p>
      </div>
      <div class="header-badge-group">
        <span class="badge warning large">{{ pendingTotal() }} waiting</span>
        <span class="badge success large">{{ verifiedTotal() }} verified users</span>
      </div>
    </header>

    <section class="notice-card warning-notice">
      <div class="notice-icon" aria-hidden="true">!</div>
      <div>
        <strong>Private identity information</strong>
        <p>Complete Aadhaar and Passport numbers are shown only to authorised reviewers. Use them only to compare the entered number with the submitted document.</p>
      </div>
    </section>

    <nav class="admin-tabs" aria-label="Identity records">
      <button type="button" [class.active]="activeTab() === 'pending'" (click)="activeTab.set('pending')">
        Waiting for review <span>{{ pendingTotal() }}</span>
      </button>
      <button type="button" [class.active]="activeTab() === 'verified'" (click)="activeTab.set('verified')">
        Verified users <span>{{ verifiedTotal() }}</span>
      </button>
    </nav>

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (success()) { <div class="alert success" role="status">{{ success() }}</div> }

    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading identity records…</p></div>
    } @else if (activeTab() === 'pending') {
      @if (pending().length === 0) {
        <section class="empty-state"><span aria-hidden="true">✓</span><h2>No documents are waiting</h2><p>New identity submissions will appear here.</p></section>
      } @else {
        <section class="table-panel panel">
          <div class="table-wrap">
            <table>
              <thead><tr><th>User</th><th>Document</th><th>Complete number</th><th>File</th><th>Submitted</th><th></th></tr></thead>
              <tbody>
                @for (item of pending(); track item.id) {
                  <tr>
                    <td><strong>{{ item.userFullName }}</strong><small>{{ item.userEmail }}</small></td>
                    <td>{{ label(item.documentType) }}</td>
                    <td><span class="full-document-number">{{ item.documentNumber }}</span></td>
                    <td><strong>{{ item.originalFileName }}</strong><small>{{ item.sizeBytes / 1024 | number:'1.0-0' }} KB</small></td>
                    <td>{{ item.submittedAtUtc | date:'medium' }}</td>
                    <td><button class="button small primary" type="button" (click)="openPending(item)">Review document</button></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    } @else {
      <section class="panel verified-users-toolbar">
        <label class="field compact-field">
          <span>Search verified users</span>
          <input #verifiedSearchInput type="search" placeholder="Name, email, phone or profile code" (input)="setVerifiedSearch(verifiedSearchInput.value)">
        </label>
        <p>{{ visibleVerifiedUsers().length }} shown</p>
      </section>

      @if (visibleVerifiedUsers().length === 0) {
        <section class="empty-state"><span aria-hidden="true">✓</span><h2>No verified users found</h2><p>Approved users matching your search will appear here.</p></section>
      } @else {
        <section class="table-panel panel">
          <div class="table-wrap">
            <table>
              <thead><tr><th>User</th><th>Role</th><th>Approved document</th><th>Complete number</th><th>Verified on</th><th></th></tr></thead>
              <tbody>
                @for (user of visibleVerifiedUsers(); track user.userId) {
                  @for (document of user.documents; track document.id; let first = $first) {
                    <tr>
                      <td>
                        @if (first) {
                          <strong>{{ user.userFullName }}</strong>
                          <small>{{ user.userEmail }}</small>
                          <small>{{ user.userPhoneNumber }}</small>
                          <small>Profile: {{ user.publicProfileCode }}</small>
                        }
                      </td>
                      <td>@if (first) { <span>{{ user.roles.join(', ') }}</span> }</td>
                      <td>{{ label(document.documentType) }}</td>
                      <td><span class="full-document-number">{{ document.documentNumber }}</span></td>
                      <td>{{ document.verifiedAtUtc | date:'medium' }}</td>
                      <td><button class="button small secondary" type="button" (click)="openVerified(user, document)">View document</button></td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    }

    @if (viewing(); as item) {
      <div class="modal-backdrop" (mousedown)="onBackdrop($event)">
        <section class="moderation-modal" role="dialog" aria-modal="true" aria-labelledby="identity-review-title">
          <header class="modal-header">
            <div>
              <span class="eyebrow">{{ item.canDecide ? 'Identity decision' : 'Verified identity' }}</span>
              <h2 id="identity-review-title">{{ label(item.documentType) }} — {{ item.fullName }}</h2>
            </div>
            <button class="modal-close" type="button" aria-label="Close" (click)="closeReview()">×</button>
          </header>

          <div class="review-layout">
            <div class="document-preview">
              @if (previewLoading()) {
                <div class="loading-state"><span class="spinner"></span><p>Opening document…</p></div>
              } @else if (previewError()) {
                <div class="alert error">{{ previewError() }}</div>
              } @else if (previewObjectUrl()) {
                @if (item.contentType === 'application/pdf') {
                  <iframe [src]="previewSafeUrl()" title="Identity document"></iframe>
                } @else {
                  <img [src]="previewObjectUrl()" alt="Identity document submitted by the user">
                }
              }
            </div>

            <aside class="decision-panel">
              <dl class="review-details">
                <div><dt>Name</dt><dd>{{ item.fullName }}</dd></div>
                <div><dt>Email</dt><dd>{{ item.email }}</dd></div>
                <div><dt>Document</dt><dd>{{ label(item.documentType) }}</dd></div>
                <div><dt>Complete number</dt><dd class="full-document-number">{{ item.documentNumber }}</dd></div>
                <div><dt>File</dt><dd>{{ item.originalFileName }}</dd></div>
              </dl>

              @if (item.canDecide) {
                <div class="review-checklist">
                  <strong>Before approving</strong>
                  <label><input type="checkbox" [formControl]="decisionForm.controls.readable"><span>The complete document is clear and readable.</span></label>
                  <label><input type="checkbox" [formControl]="decisionForm.controls.typeMatches"><span>The selected document type is correct.</span></label>
                  <label><input type="checkbox" [formControl]="decisionForm.controls.numberMatches"><span>The document number matches {{ item.documentNumber }}.</span></label>
                </div>
                <form [formGroup]="decisionForm">
                  <label class="field"><span>Reason when rejecting</span><textarea rows="4" maxlength="500" formControlName="reason" placeholder="Explain what the user must correct"></textarea></label>
                </form>
                <div class="modal-actions">
                  <button class="button ghost" type="button" (click)="closeReview()">Cancel</button>
                  <button class="button danger" type="button" (click)="submitDecision(false)" [disabled]="submitting()">Reject</button>
                  <button class="button primary" type="button" (click)="submitDecision(true)" [disabled]="submitting() || !allChecksComplete()">Approve</button>
                </div>
              } @else {
                <button class="button secondary wide" type="button" (click)="closeReview()">Close</button>
              }
            </aside>
          </div>
        </section>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminVerificationComponent {
  private readonly service = inject(VerificationService);
  private readonly errors = inject(ErrorMessageService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  readonly activeTab = signal<VerificationTab>('pending');
  readonly pending = signal<PendingIdentityDocumentDto[]>([]);
  readonly verified = signal<VerifiedIdentityUserDto[]>([]);
  readonly verifiedSearch = signal('');
  readonly pendingTotal = signal(0);
  readonly verifiedTotal = signal(0);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly success = signal('');
  readonly viewing = signal<DocumentView | null>(null);
  readonly previewLoading = signal(false);
  readonly previewError = signal('');
  readonly previewObjectUrl = signal<string | null>(null);
  readonly previewSafeUrl = signal<SafeResourceUrl | null>(null);
  readonly submitting = signal(false);

  readonly visibleVerifiedUsers = computed(() => {
    const query = this.verifiedSearch().trim().toLowerCase();
    if (!query) return this.verified();
    return this.verified().filter((user) =>
      [user.userFullName, user.userEmail, user.userPhoneNumber, user.publicProfileCode, ...user.roles]
        .some((value) => value.toLowerCase().includes(query)) ||
      user.documents.some((document) =>
        document.documentNumber.toLowerCase().includes(query) ||
        this.label(document.documentType).toLowerCase().includes(query)));
  });

  readonly decisionForm = this.fb.nonNullable.group({
    readable: [false],
    typeMatches: [false],
    numberMatches: [false],
    reason: ['', [Validators.maxLength(500)]]
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.releasePreviewUrl());
    this.load();
  }

  label(type: IdentityDocumentType): string {
    return documentTypeLabel[type];
  }

  setVerifiedSearch(value: string): void {
    this.verifiedSearch.set(value);
  }

  allChecksComplete(): boolean {
    return this.decisionForm.controls.readable.value &&
      this.decisionForm.controls.typeMatches.value &&
      this.decisionForm.controls.numberMatches.value;
  }

  openPending(item: PendingIdentityDocumentDto): void {
    this.open({
      id: item.id,
      fullName: item.userFullName,
      email: item.userEmail,
      documentType: item.documentType,
      documentNumber: item.documentNumber,
      originalFileName: item.originalFileName,
      contentType: item.contentType,
      submittedAtUtc: item.submittedAtUtc,
      canDecide: true
    });
  }

  openVerified(user: VerifiedIdentityUserDto, document: VerifiedIdentityDocumentDto): void {
    this.open({
      id: document.id,
      fullName: user.userFullName,
      email: user.userEmail,
      documentType: document.documentType,
      documentNumber: document.documentNumber,
      originalFileName: document.originalFileName,
      contentType: document.contentType,
      submittedAtUtc: document.verifiedAtUtc,
      canDecide: false
    });
  }

  private open(item: DocumentView): void {
    this.releasePreviewUrl();
    this.viewing.set(item);
    this.previewLoading.set(true);
    this.previewError.set('');
    this.decisionForm.reset({ readable: false, typeMatches: false, numberMatches: false, reason: '' });

    this.service.getDocumentFile(item.id).pipe(finalize(() => this.previewLoading.set(false))).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        this.previewObjectUrl.set(url);
        this.previewSafeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
        if (blob.type) this.viewing.update((value) => value ? { ...value, contentType: blob.type } : value);
      },
      error: (error: unknown) => this.previewError.set(this.errors.getMessage(error))
    });
  }

  submitDecision(approve: boolean): void {
    const item = this.viewing();
    if (!item || !item.canDecide || this.submitting()) return;

    const reason = this.decisionForm.controls.reason.value.trim();
    if (!approve && !reason) {
      this.error.set('Enter a clear reason before rejecting the document.');
      return;
    }

    this.submitting.set(true);
    this.error.set('');
    this.success.set('');
    this.service.decide(item.id, approve, approve ? null : reason).pipe(
      finalize(() => this.submitting.set(false))
    ).subscribe({
      next: () => {
        this.success.set(approve ? 'User identity verified.' : 'Document rejected with a correction reason.');
        this.closeReview();
        this.load(false);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    if (this.viewing() && !this.submitting()) this.closeReview();
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget && !this.submitting()) this.closeReview();
  }

  closeReview(): void {
    this.viewing.set(null);
    this.releasePreviewUrl();
  }

  private releasePreviewUrl(): void {
    const url = this.previewObjectUrl();
    if (url) URL.revokeObjectURL(url);
    this.previewObjectUrl.set(null);
    this.previewSafeUrl.set(null);
  }

  private load(showLoading = true): void {
    if (showLoading) this.loading.set(true);
    this.error.set('');

    forkJoin({
      pending: this.service.getPending(1, 100),
      verified: this.service.getVerifiedUsers(1, 100)
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: ({ pending, verified }) => {
        this.pending.set(pending.items);
        this.pendingTotal.set(pending.totalCount);
        this.verified.set(verified.items);
        this.verifiedTotal.set(verified.totalCount);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }
}
