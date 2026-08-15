import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { SupportService } from '../../core/services/support.service';
import { SupportTicketDto, SupportTicketStatus } from '../../models/api.models';

@Component({
  selector: 'app-help-center',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe],
  template: `
    <header class="help-hero panel">
      <div>
        <span class="eyebrow">Help & Support</span>
        <h1>How can we help?</h1>
        <p>Find a quick answer or send a request. You can follow every update from this page.</p>
      </div>
      <div class="help-hero-badge">
        <strong>{{ openRequestCount() }}</strong>
        <span>{{ openRequestCount() === 1 ? 'open request' : 'open requests' }}</span>
      </div>
    </header>

    <section class="faq-section">
      <div class="section-heading">
        <div><span class="eyebrow">Quick answers</span><h2>Frequently asked questions</h2></div>
      </div>
      <div class="faq-grid">
        @for (item of faqs; track item.question) {
          <article class="panel faq-card">
            <span class="faq-icon" aria-hidden="true">?</span>
            <div><h3>{{ item.question }}</h3><p>{{ item.answer }}</p></div>
          </article>
        }
      </div>
    </section>

    <section class="support-layout">
      <form class="panel support-form-panel" [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="support-panel-heading">
          <div><span class="eyebrow">Contact support</span><h2>Send a request</h2></div>
          <p>Include the property, application or tenancy name when it helps us understand the issue.</p>
        </div>

        @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
        @if (success()) { <div class="alert success" role="status">{{ success() }}</div> }

        <div class="support-form-fields">
          <label class="field">
            <span>What do you need help with?</span>
            <select formControlName="category">
              <option value="">Choose a category</option>
              <option>Account and sign-in</option>
              <option>Identity verification</option>
              <option>Property listing</option>
              <option>Applications and tenancies</option>
              <option>Messages</option>
              <option>Ratings and reviews</option>
              <option>Other</option>
            </select>
            @if (form.controls.category.touched && form.controls.category.invalid) {
              <small class="field-error">Choose a category.</small>
            }
          </label>

          <label class="field">
            <span>Subject</span>
            <input maxlength="160" formControlName="subject" placeholder="Briefly describe the issue">
            <small class="form-hint">{{ form.controls.subject.value.length }}/160</small>
          </label>

          <label class="field">
            <span>Details</span>
            <textarea rows="5" maxlength="3000" formControlName="description" placeholder="Tell us what happened, what you expected and what help you need."></textarea>
            <small class="form-hint">{{ form.controls.description.value.length }}/3000</small>
          </label>
        </div>

        <div class="support-form-actions">
          <button class="button primary" type="submit" [disabled]="form.invalid || saving()">
            {{ saving() ? 'Sending…' : 'Send request' }}
          </button>
        </div>
      </form>

      <section class="panel support-history-panel">
        <div class="support-panel-heading history-heading">
          <div><span class="eyebrow">Your requests</span><h2>Support history</h2></div>
          @if (tickets().length > 0) { <span class="badge neutral">{{ tickets().length }} total</span> }
        </div>

        @if (loading()) {
          <div class="loading-state compact-loading"><span class="spinner"></span><p>Loading your requests…</p></div>
        } @else if (tickets().length === 0) {
          <div class="empty-state compact-empty-state">
            <span aria-hidden="true">?</span>
            <h3>No support requests yet</h3>
            <p>Requests you send will appear here with their latest status and reply.</p>
          </div>
        } @else {
          <div class="support-ticket-list">
            @for (ticket of tickets(); track ticket.id) {
              <article class="support-ticket">
                <header>
                  <div>
                    <span class="eyebrow">{{ ticket.category }}</span>
                    <h3>{{ ticket.subject }}</h3>
                  </div>
                  <span class="badge"
                    [class.success]="ticket.status === SupportTicketStatus.Resolved || ticket.status === SupportTicketStatus.Closed"
                    [class.warning]="ticket.status < SupportTicketStatus.Resolved">
                    {{ status(ticket.status) }}
                  </span>
                </header>
                <p>{{ ticket.description }}</p>
                <small>Sent {{ ticket.createdAtUtc | date:'medium' }}</small>
                @if (ticket.adminReply) {
                  <div class="support-reply"><strong>Reply from Rent Master</strong><p>{{ ticket.adminReply }}</p></div>
                }
              </article>
            }
          </div>
        }
      </section>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class HelpCenterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(SupportService);
  private readonly errors = inject(ErrorMessageService);
  readonly SupportTicketStatus = SupportTicketStatus;
  readonly tickets = signal<SupportTicketDto[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly faqs = [
    { question: 'How do I verify my identity?', answer: 'Open Identity verification and submit Aadhaar or Passport. Public demo deployments can approve a valid sample submission immediately; normal deployments send it to an authorised reviewer.' },
    { question: 'How do I add property photos?', answer: 'Owners can attach up to 10 JPG, PNG or WEBP photos while creating or editing a property. The first photo becomes the main listing image.' },
    { question: 'When can I leave a review?', answer: 'A review becomes available after both parties approve the tenancy closure and the final handover is completed.' },
    { question: 'What happens after I submit a review?', answer: 'The review is published immediately. The reviewed person can report it for checking, and an authorised reviewer can keep or remove it after reviewing the concern.' },
    { question: 'How do messages work?', answer: 'Messages stay connected to a property, application or tenancy. One tick means sent, two ticks mean delivered to the recipient inbox, and blue ticks mean read.' },
    { question: 'How does maintenance work?', answer: 'An owner or tenant raises an issue against an active tenancy. The owner or admin assigns it to maintenance staff, who start and complete the job before the owner closes it.' },
    { question: 'How do I follow a support request?', answer: 'Open Help & Support at any time. The latest status and reply are shown in Support history.' }
  ];

  readonly form = this.fb.nonNullable.group({
    category: ['', Validators.required],
    subject: ['', [Validators.required, Validators.maxLength(160)]],
    description: ['', [Validators.required, Validators.maxLength(3000)]]
  });

  constructor() { this.load(); }

  openRequestCount(): number {
    return this.tickets().filter(ticket =>
      ticket.status === SupportTicketStatus.Open || ticket.status === SupportTicketStatus.InProgress).length;
  }

  status(value: SupportTicketStatus): string {
    return ({ 1: 'Open', 2: 'In progress', 3: 'Resolved', 4: 'Closed' } as Record<number, string>)[value] ?? 'Open';
  }

  submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.error.set('');
    this.success.set('');
    this.service.create(this.form.getRawValue())
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.form.reset({ category: '', subject: '', description: '' });
          this.success.set('Your support request was sent.');
          this.load(false);
        },
        error: (error: unknown) => this.error.set(this.errors.getMessage(error))
      });
  }

  private load(showLoading = true): void {
    if (showLoading) this.loading.set(true);
    this.service.getMine()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: result => this.tickets.set(result.items),
        error: error => this.error.set(this.errors.getMessage(error))
      });
  }
}
