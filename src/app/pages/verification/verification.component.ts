import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { VerificationService } from '../../core/services/verification.service';
import {
  IdentityDocumentDto,
  IdentityDocumentType,
  VerificationStatus,
  VerificationStatusDto
} from '../../models/api.models';
import { documentTypeLabel, statusClass, verificationStatusLabel } from '../../shared/status-labels';

@Component({
  selector: 'app-verification',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe],
  template: `
    <header class="page-header verification-header">
      <div>
        <span class="eyebrow">Private onboarding</span>
        <h1>Verify with Aadhaar or Passport</h1>
        <p>{{ status()?.autoApprovalEnabled ? 'Demo verification is enabled. A valid submission is approved immediately.' : 'Choose either accepted document. Your account becomes verified after any one document is approved by an authorised Rent Master reviewer.' }}</p>
      </div>
      @if (status()) {
        <span [class]="overallBadgeClass()">{{ overallStatusLabel() }}</span>
      }
    </header>

    <section class="verification-policy panel">
      <div class="policy-logo-wrap">
        <img src="/assets/brand/rent-master-icon.png" alt="Rent Master logo">
      </div>
      <div class="policy-copy">
        <span class="eyebrow">Verification rule</span>
        <h2>{{ minimumRequired() }} approved document required</h2>
        <p>Submit <strong>{{ acceptedDocumentText() }}</strong>. You do not need to upload both documents.</p>
      </div>
      <div class="policy-progress" aria-label="Verification progress">
        <strong>{{ approvedCount() }}/{{ minimumRequired() }}</strong>
        <span>approved</span>
      </div>
    </section>

    @if (status()?.autoApprovalEnabled) {
      <section class="notice-card demo-notice">
        <div class="notice-icon">D</div>
        <div>
          <strong>Public demo mode is enabled</strong>
          <p>Use sample document values and sample files only. Do not upload a real Aadhaar, Passport, or other personal identity document to a public demonstration environment.</p>
        </div>
      </section>
    }

    <section class="notice-card info-notice">
      <div class="notice-icon">i</div>
      <div>
        <strong>Your privacy matters</strong>
        <p>Your complete document number is encrypted and can be viewed only by authorised identity reviewers. Other owners and tenants cannot see it. Upload a PDF, JPEG or PNG file up to 5 MB.</p>
      </div>
    </section>

    @if (status()?.autoApprovalEnabled) {
      <section class="notice-card neutral-notice review-process-notice">
        <div class="notice-icon">✓</div>
        <div>
          <strong>Demo approval flow</strong>
          <p>For this deployment, a valid upload is approved automatically so visitors can continue to property and tenancy features without waiting for an administrator.</p>
        </div>
      </section>
    } @else {
      <section class="notice-card neutral-notice review-process-notice">
        <div class="notice-icon">✓</div>
        <div>
          <strong>Who reviews the document?</strong>
          <p>An authorised Rent Master reviewer opens the protected file, checks that it is readable and matches the submitted details, and then approves it or returns it with a clear reason. Owners and tenants cannot access another user’s identity file.</p>
        </div>
      </section>
    }

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (success()) { <div class="alert success" role="status">{{ success() }}</div> }

    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading verification status…</p></div>
    } @else {
      <div class="verification-grid" [formGroup]="form">
        @for (type of acceptedDocuments(); track type) {
          <article class="panel document-card" [class.document-card-complete]="status()?.isComplete">
            <div class="document-heading">
              <span class="document-icon">{{ type === IdentityDocumentType.Aadhaar ? 'ID' : 'PP' }}</span>
              <div>
                <h2>{{ documentLabel(type) }}</h2>
                <p>{{ documentSubtitle(type) }}</p>
              </div>
              @if (documentFor(type); as document) {
                <span [class]="badgeClass(document.status)">{{ verificationLabel(document.status) }}</span>
              } @else if (status()?.isComplete) {
                <span class="badge neutral">Optional</span>
              } @else {
                <span class="badge neutral">Not submitted</span>
              }
            </div>

            @if (documentFor(type); as document) {
              <div class="document-summary">
                <div><span>Document number</span><strong>{{ document.documentNumber }}</strong></div>
                <div><span>Submitted</span><strong>{{ document.submittedAtUtc | date:'mediumDate' }}</strong></div>
                @if (document.reviewedAtUtc) {
                  <div class="span-two"><span>Reviewed</span><strong>{{ document.reviewedAtUtc | date:'medium' }}</strong></div>
                }
              </div>

              @if (document.status === VerificationStatus.Pending) {
                <div class="pending-message">⌛ Waiting for an authorised reviewer to check this document.</div>
              }
              @if (document.status === VerificationStatus.Rejected) {
                <div class="alert error compact"><strong>Rejected:</strong> {{ document.rejectionReason || 'No reason was provided.' }}</div>
                @if (status()?.isComplete) {
                  <div class="optional-message">Your other document is already approved, so no further action is required.</div>
                }
              }
              @if (document.status === VerificationStatus.Verified) {
                <div class="verified-message">✓ Approved. Your identity requirement is complete.</div>
              }
            } @else if (status()?.isComplete) {
              <div class="optional-document-state">
                <span>✓</span>
                <div>
                  <strong>No second document needed</strong>
                  <p>Your identity is already verified using the approved alternative document.</p>
                </div>
              </div>
            }

            @if ((!documentFor(type) || documentFor(type)?.status === VerificationStatus.Rejected) && !status()?.isComplete) {
              <div class="upload-form">
                <label class="field">
                  <span>{{ documentLabel(type) }} number</span>
                  <input
                    [formControlName]="controlName(type)"
                    [inputMode]="type === IdentityDocumentType.Aadhaar ? 'numeric' : 'text'"
                    [placeholder]="type === IdentityDocumentType.Aadhaar ? '12-digit Aadhaar number' : 'Passport number'">
                </label>

                <label class="file-drop">
                  <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" (change)="selectFile($event, type)">
                  <span class="file-icon">↑</span>
                  <strong>{{ selectedFile(type)?.name || 'Choose document file' }}</strong>
                  <small>PDF, JPEG or PNG · maximum 5 MB</small>
                </label>

                <label class="check-field">
                  <input type="checkbox" [formControlName]="consentControlName(type)">
                  <span>I consent to private identity verification under policy version 1.0.</span>
                </label>

                <button class="button primary wide" type="button" (click)="submit(type)" [disabled]="uploadingType() !== null">
                  {{ uploadingType() === type ? 'Uploading…' : (documentFor(type) ? 'Resubmit document' : 'Submit this document') }}
                </button>
              </div>
            }
          </article>
        }
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VerificationComponent {
  private readonly service = inject(VerificationService);
  private readonly errors = inject(ErrorMessageService);
  private readonly fb = inject(FormBuilder);

  readonly IdentityDocumentType = IdentityDocumentType;
  readonly VerificationStatus = VerificationStatus;
  readonly loading = signal(true);
  readonly uploadingType = signal<IdentityDocumentType | null>(null);
  readonly status = signal<VerificationStatusDto | null>(null);
  readonly error = signal('');
  readonly success = signal('');
  readonly selectedFiles = signal<Partial<Record<IdentityDocumentType, File>>>({});

  readonly form = this.fb.nonNullable.group({
    aadhaarNumber: ['', [Validators.required, Validators.pattern(/^\d{12}$/)]],
    passportNumber: ['', [Validators.required, Validators.pattern(/^[A-Za-z0-9]{6,20}$/)]],
    aadhaarConsent: [false, Validators.requiredTrue],
    passportConsent: [false, Validators.requiredTrue]
  });

  readonly minimumRequired = computed(() => Math.max(1, this.status()?.minimumVerifiedDocuments ?? 1));

  readonly approvedCount = computed(() => {
    const accepted = new Set(this.acceptedDocuments());
    return new Set(
      (this.status()?.documents ?? [])
        .filter((document) => accepted.has(document.documentType) && document.status === VerificationStatus.Verified)
        .map((document) => document.documentType)
    ).size;
  });

  readonly acceptedDocumentText = computed(() =>
    this.acceptedDocuments().map((type) => documentTypeLabel[type]).join(' or '));

  readonly overallStatusLabel = computed(() => {
    const current = this.status();
    if (!current) return 'Loading';
    if (current.isComplete) return 'Verification complete';
    if (current.documents.some((document) => document.status === VerificationStatus.Pending)) return 'Pending review';
    if (current.documents.some((document) => document.status === VerificationStatus.Rejected)) return 'Choose another or resubmit';
    if (current.documents.length === 0) return 'Not submitted';
    return 'Action required';
  });

  readonly overallBadgeClass = computed(() => {
    const label = this.overallStatusLabel();
    if (label === 'Verification complete') return 'badge success large';
    if (label === 'Pending review') return 'badge warning large';
    if (label === 'Not submitted') return 'badge neutral large';
    return 'badge danger large';
  });

  constructor() {
    this.loadStatus();
  }

  acceptedDocuments(): IdentityDocumentType[] {
    const configured = this.status()?.requiredDocuments ?? [
      IdentityDocumentType.Aadhaar,
      IdentityDocumentType.Passport
    ];
    return [...new Set(configured)];
  }

  documentFor(type: IdentityDocumentType): IdentityDocumentDto | undefined {
    return this.status()?.documents.find((document) => document.documentType === type);
  }

  documentSubtitle(type: IdentityDocumentType): string {
    if (this.status()?.isComplete && !this.documentFor(type)) return 'Optional alternative document';
    return 'Accepted identity document';
  }

  documentLabel(type: IdentityDocumentType): string {
    return documentTypeLabel[type];
  }

  verificationLabel(value: VerificationStatus): string {
    return verificationStatusLabel[value];
  }

  badgeClass(value: VerificationStatus): string {
    return statusClass(verificationStatusLabel[value]);
  }

  controlName(type: IdentityDocumentType): 'aadhaarNumber' | 'passportNumber' {
    return type === IdentityDocumentType.Aadhaar ? 'aadhaarNumber' : 'passportNumber';
  }

  consentControlName(type: IdentityDocumentType): 'aadhaarConsent' | 'passportConsent' {
    return type === IdentityDocumentType.Aadhaar ? 'aadhaarConsent' : 'passportConsent';
  }

  selectFile(event: Event, type: IdentityDocumentType): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const allowedTypes = new Set(['application/pdf', 'image/jpeg', 'image/png']);
    if (!allowedTypes.has(file.type)) {
      this.error.set('Only PDF, JPEG and PNG files are allowed.');
      input.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.error.set('The selected file is larger than 5 MB.');
      input.value = '';
      return;
    }

    this.selectedFiles.update((files) => ({ ...files, [type]: file }));
    this.error.set('');
  }

  selectedFile(type: IdentityDocumentType): File | undefined {
    return this.selectedFiles()[type];
  }

  submit(type: IdentityDocumentType): void {
    const numberControl = this.form.controls[this.controlName(type)];
    const consentControl = this.form.controls[this.consentControlName(type)];
    const file = this.selectedFile(type);

    if (numberControl.invalid || consentControl.invalid || !file) {
      numberControl.markAsTouched();
      consentControl.markAsTouched();
      this.error.set('Enter a valid document number, select a file, and accept the verification consent.');
      return;
    }

    this.uploadingType.set(type);
    this.error.set('');
    this.success.set('');

    this.service.submitDocument(type, numberControl.value, file).pipe(
      finalize(() => this.uploadingType.set(null))
    ).subscribe({
      next: () => {
        this.success.set(`${documentTypeLabel[type]} was submitted and is waiting for review.`);
        numberControl.reset('');
        consentControl.reset(false);
        this.selectedFiles.update((files) => ({ ...files, [type]: undefined }));
        this.loadStatus(false);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  private loadStatus(showLoader = true): void {
    if (showLoader) this.loading.set(true);
    this.service.getStatus().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (status) => this.status.set({
        ...status,
        requiredDocuments: [...new Set(status.requiredDocuments)],
        minimumVerifiedDocuments: Math.max(1, status.minimumVerifiedDocuments ?? 1)
      }),
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }
}
