import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { finalize } from 'rxjs';
import { VerificationService } from '../../core/services/verification.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { IdentityDocumentType, PendingIdentityDocumentDto } from '../../models/api.models';
import { documentTypeLabel } from '../../shared/status-labels';

@Component({
  selector: 'app-admin-verification',
  standalone: true,
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule],
  template: `
    <header class="page-header">
      <div>
        <span class="eyebrow">Moderator queue</span>
        <h1>Pending identity documents</h1>
        <p>Admins and Moderators review the private file, compare it with the submitted document type and masked number, and record an approval or a clear rejection reason.</p>
      </div>
      <span class="badge warning large">{{ totalCount() }} pending</span>
    </header>

    <section class="notice-card warning-notice">
      <div class="notice-icon">!</div>
      <div>
        <strong>Sensitive personal data</strong>
        <p>Open documents only for verification. Do not download, copy, photograph, share or retain files outside Rent Master. File access and decisions are written to the audit log.</p>
      </div>
    </section>

    <section class="moderation-steps panel">
      <div><b>1</b><span><strong>Open</strong><small>Preview the uploaded PDF or image.</small></span></div>
      <div><b>2</b><span><strong>Compare</strong><small>Check document type, name, photo and visible number ending.</small></span></div>
      <div><b>3</b><span><strong>Decide</strong><small>Approve, or reject with a specific correction reason.</small></span></div>
    </section>

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (success()) { <div class="alert success" role="status">{{ success() }}</div> }

    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading moderation queue…</p></div>
    } @else if (documents().length === 0) {
      <section class="empty-state"><span>✓</span><h2>Queue is clear</h2><p>There are no pending identity documents.</p></section>
    } @else {
      <section class="table-panel panel">
        <div class="table-wrap">
          <table>
            <thead><tr><th>Applicant</th><th>Document</th><th>File</th><th>Submitted</th><th class="actions-cell">Review</th></tr></thead>
            <tbody>
              @for (document of documents(); track document.id) {
                <tr>
                  <td><strong>{{ document.userFullName }}</strong><small>{{ document.userEmail }}</small><small><code>{{ document.userId }}</code></small></td>
                  <td><strong>{{ label(document.documentType) }}</strong><small>{{ document.maskedNumber }}</small></td>
                  <td><strong>{{ document.originalFileName }}</strong><small>{{ document.contentType }} · {{ document.sizeBytes / 1024 | number:'1.0-0' }} KB</small></td>
                  <td>{{ document.submittedAtUtc | date:'medium' }}</td>
                  <td class="actions-cell"><button class="button small primary" type="button" (click)="review(document)">Review document</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    @if (reviewing(); as document) {
      <div class="modal-backdrop" role="presentation">
        <section class="moderation-modal" role="dialog" aria-modal="true" aria-labelledby="review-title">
          <header class="modal-header">
            <div>
              <span class="eyebrow">KYC decision</span>
              <h2 id="review-title">Review {{ label(document.documentType) }}</h2>
            </div>
            <button class="modal-close" type="button" aria-label="Close review" (click)="closeReview()">×</button>
          </header>

          <div class="review-layout">
            <div class="document-preview">
              @if (previewLoading()) {
                <div class="loading-state"><span class="spinner"></span><p>Opening protected file…</p></div>
              } @else if (previewError()) {
                <div class="alert error">{{ previewError() }}</div>
              } @else if (previewObjectUrl()) {
                @if (document.contentType === 'application/pdf') {
                  <iframe [src]="previewSafeUrl()" title="Identity document PDF preview"></iframe>
                } @else {
                  <img [src]="previewObjectUrl()" [alt]="label(document.documentType) + ' preview'">
                }
              }
            </div>

            <aside class="decision-panel">
              <div class="review-person">
                <div class="avatar large">{{ initials(document.userFullName) }}</div>
                <div><strong>{{ document.userFullName }}</strong><small>{{ document.userEmail }}</small></div>
              </div>

              <dl class="review-details">
                <div><dt>Document type</dt><dd>{{ label(document.documentType) }}</dd></div>
                <div><dt>Number ending</dt><dd>{{ document.maskedNumber }}</dd></div>
                <div><dt>Submitted</dt><dd>{{ document.submittedAtUtc | date:'medium' }}</dd></div>
                <div><dt>File</dt><dd>{{ document.originalFileName }}</dd></div>
              </dl>

              <div class="review-checklist">
                <strong>Before approving</strong>
                <label><input type="checkbox" [formControl]="decisionForm.controls.readable"> <span>The file is readable and appears genuine.</span></label>
                <label><input type="checkbox" [formControl]="decisionForm.controls.typeMatches"> <span>The document type matches the submission.</span></label>
                <label><input type="checkbox" [formControl]="decisionForm.controls.numberMatches"> <span>The visible number ending matches {{ document.maskedNumber }}.</span></label>
              </div>

              <form [formGroup]="decisionForm">
                <label class="field">
                  <span>Rejection reason</span>
                  <textarea rows="4" maxlength="500" formControlName="reason" placeholder="Required only when rejecting. Example: Image is blurred; upload a clear full-page copy."></textarea>
                  <small class="form-hint">The user will see this reason and can resubmit the document.</small>
                </label>
              </form>

              @if (decisionError()) { <div class="alert error compact">{{ decisionError() }}</div> }

              <div class="modal-actions">
                <button class="button ghost" type="button" (click)="closeReview()" [disabled]="submitting()">Cancel</button>
                <button class="button danger" type="button" (click)="submitDecision(false)" [disabled]="submitting()">{{ submitting() ? 'Saving…' : 'Reject' }}</button>
                <button class="button primary" type="button" (click)="submitDecision(true)" [disabled]="submitting() || previewLoading() || !!previewError()">{{ submitting() ? 'Saving…' : 'Approve' }}</button>
              </div>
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

  readonly documents = signal<PendingIdentityDocumentDto[]>([]);
  readonly totalCount = signal(0);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly success = signal('');
  readonly reviewing = signal<PendingIdentityDocumentDto | null>(null);
  readonly previewLoading = signal(false);
  readonly previewError = signal('');
  readonly previewObjectUrl = signal<string | null>(null);
  readonly previewSafeUrl = signal<SafeResourceUrl | null>(null);
  readonly submitting = signal(false);
  readonly decisionError = signal('');
  readonly decisionForm = this.fb.nonNullable.group({
    readable: [false],
    typeMatches: [false],
    numberMatches: [false],
    reason: ['', [Validators.maxLength(500)]]
  });

  constructor() {
    this.load();
  }

  label(type: IdentityDocumentType): string {
    return documentTypeLabel[type];
  }

  initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'RM';
  }

  review(document: PendingIdentityDocumentDto): void {
    this.releasePreviewUrl();
    this.reviewing.set(document);
    this.previewLoading.set(true);
    this.previewError.set('');
    this.decisionError.set('');
    this.decisionForm.reset({ readable: false, typeMatches: false, numberMatches: false, reason: '' });

    this.service.getDocumentFile(document.id).pipe(
      finalize(() => this.previewLoading.set(false))
    ).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        this.previewObjectUrl.set(url);
        this.previewSafeUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(url));
      },
      error: (error: unknown) => this.previewError.set(this.errors.getMessage(error))
    });
  }

  closeReview(): void {
    this.reviewing.set(null);
    this.decisionForm.reset({ readable: false, typeMatches: false, numberMatches: false, reason: '' });
    this.decisionError.set('');
    this.previewError.set('');
    this.releasePreviewUrl();
  }

  submitDecision(approve: boolean): void {
    const document = this.reviewing();
    if (!document) return;

    const reason = this.decisionForm.controls.reason.value.trim();
    if (approve && !(
      this.decisionForm.controls.readable.value &&
      this.decisionForm.controls.typeMatches.value &&
      this.decisionForm.controls.numberMatches.value
    )) {
      this.decisionError.set('Complete all three verification checks before approving the document.');
      return;
    }
    if (!approve && !reason) {
      this.decisionError.set('Enter a clear rejection reason so the user knows what to correct.');
      return;
    }
    if (this.decisionForm.invalid) {
      this.decisionError.set('The rejection reason must be at most 500 characters.');
      return;
    }

    const action = approve ? 'approve' : 'reject';
    if (!window.confirm(`Are you sure you want to ${action} this ${this.label(document.documentType)} document?`)) return;

    this.submitting.set(true);
    this.decisionError.set('');
    this.service.decide(document.id, approve, approve ? null : reason).pipe(
      finalize(() => this.submitting.set(false))
    ).subscribe({
      next: () => {
        this.success.set(`${this.label(document.documentType)} for ${document.userFullName} was ${approve ? 'approved' : 'rejected'}.`);
        this.closeReview();
        this.load(false);
      },
      error: (error: unknown) => this.decisionError.set(this.errors.getMessage(error))
    });
  }

  private load(showLoader = true): void {
    if (showLoader) this.loading.set(true);
    this.error.set('');
    this.service.getPending(1, 50).pipe(
      finalize(() => this.loading.set(false))
    ).subscribe({
      next: (result) => {
        this.documents.set(result.items);
        this.totalCount.set(result.totalCount);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  private releasePreviewUrl(): void {
    const url = this.previewObjectUrl();
    if (url) URL.revokeObjectURL(url);
    this.previewObjectUrl.set(null);
    this.previewSafeUrl.set(null);
  }
}
