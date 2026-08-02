import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, interval } from 'rxjs';
import { ChatService } from '../../core/services/chat.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { ChatConversationDto, ChatMessageDto } from '../../models/api.models';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  template: `
    <header class="page-header">
      <div>
        <span class="eyebrow">Owner–tenant communication</span>
        <h1>Messages</h1>
        <p>Every conversation is linked to a property. Application and tenancy updates are recorded as system messages.</p>
      </div>
    </header>

    @if (error()) { <div class="alert error">{{ error() }}</div> }

    <section class="chat-shell panel">
      <aside class="conversation-list" aria-label="Conversations">
        <div class="conversation-list-heading">
          <div><span class="eyebrow">Inbox</span><h2>Conversations</h2></div>
          <button class="icon-button light" type="button" aria-label="Refresh conversations" (click)="loadConversations()">↻</button>
        </div>

        @if (loadingConversations()) {
          <div class="chat-list-state"><span class="spinner"></span><p>Loading messages…</p></div>
        } @else if (conversations().length === 0) {
          <div class="chat-list-state"><span class="chat-empty-icon">✉</span><h3>No conversations yet</h3><p>Tenants can start a conversation from a property page.</p></div>
        } @else {
          @for (conversation of conversations(); track conversation.id) {
            <button
              type="button"
              class="conversation-item"
              [class.active]="selectedConversation()?.id === conversation.id"
              (click)="selectConversation(conversation)">
              <span class="avatar">{{ initials(conversation.counterpartyDisplayName) }}</span>
              <span class="conversation-copy">
                <span class="conversation-row"><strong>{{ conversation.counterpartyDisplayName }}</strong><small>{{ conversation.lastMessageAtUtc ? (conversation.lastMessageAtUtc | date:'shortTime') : '' }}</small></span>
                <span class="conversation-property">{{ conversation.propertyTitle }}</span>
                <span class="conversation-preview">{{ conversation.lastMessagePreview || 'Conversation opened' }}</span>
              </span>
              @if (conversation.unreadCount > 0) { <span class="unread-count">{{ conversation.unreadCount }}</span> }
            </button>
          }
        }
      </aside>

      <div class="chat-panel">
        @if (selectedConversation(); as conversation) {
          <header class="chat-header">
            <div class="avatar large">{{ initials(conversation.counterpartyDisplayName) }}</div>
            <div>
              <strong>{{ conversation.counterpartyDisplayName }}</strong>
              <span>{{ conversation.propertyTitle }} · {{ conversation.counterpartyProfileCode }}</span>
            </div>
            <a class="button ghost small" [routerLink]="['/properties', conversation.propertyId]">View property</a>
          </header>

          <div class="message-area" aria-live="polite">
            @if (loadingMessages()) {
              <div class="chat-list-state"><span class="spinner"></span><p>Loading conversation…</p></div>
            } @else if (messages().length === 0) {
              <div class="chat-list-state"><span class="chat-empty-icon">✉</span><h3>Start the conversation</h3><p>Ask about availability, visits, house rules or the application.</p></div>
            } @else {
              @for (message of messages(); track message.id) {
                @if (message.isSystemMessage) {
                  <div class="system-message"><span>{{ message.content }}</span><small>{{ message.createdAtUtc | date:'medium' }}</small></div>
                } @else {
                  <article class="message-bubble" [class.mine]="message.isMine">
                    <strong>{{ message.isMine ? 'You' : message.senderDisplayName }}</strong>
                    <p>{{ message.content }}</p>
                    <small>{{ message.createdAtUtc | date:'short' }} @if (message.isMine) { <span>· {{ message.readAtUtc ? 'Read' : 'Sent' }}</span> }</small>
                  </article>
                }
              }
            }
          </div>

          <form class="message-composer" [formGroup]="form" (ngSubmit)="send()">
            <label class="field composer-field">
              <span class="sr-only">Message</span>
              <textarea rows="2" maxlength="2000" formControlName="content" placeholder="Type a message…"></textarea>
            </label>
            <button class="button primary" type="submit" [disabled]="sending() || form.invalid">{{ sending() ? 'Sending…' : 'Send' }}</button>
          </form>
        } @else {
          <div class="chat-welcome">
            <span class="chat-empty-icon">✉</span>
            <h2>Select a conversation</h2>
            <p>Property enquiries, applications and tenancy updates remain together in one private thread.</p>
          </div>
        }
      </div>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChatComponent {
  private readonly service = inject(ChatService);
  private readonly errors = inject(ErrorMessageService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly conversations = signal<ChatConversationDto[]>([]);
  readonly selectedConversation = signal<ChatConversationDto | null>(null);
  readonly messages = signal<ChatMessageDto[]>([]);
  readonly loadingConversations = signal(true);
  readonly loadingMessages = signal(false);
  readonly sending = signal(false);
  readonly error = signal('');
  readonly form = this.fb.nonNullable.group({
    content: ['', [Validators.required, Validators.maxLength(2000)]]
  });

  constructor() {
    this.loadConversations();
    interval(5000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadConversations(false);
      const selected = this.selectedConversation();
      if (selected) this.loadMessages(selected.id, false);
    });
  }

  loadConversations(showLoading = true): void {
    if (showLoading) this.loadingConversations.set(true);
    this.service.getConversations().pipe(
      finalize(() => this.loadingConversations.set(false))
    ).subscribe({
      next: (result) => {
        this.conversations.set(result.items);
        const selectedId = this.selectedConversation()?.id ?? this.route.snapshot.queryParamMap.get('conversation');
        const selected = (selectedId
          ? result.items.find((item) => item.id === selectedId)
          : result.items[0]) ?? null;

        if (selected) {
          const selectionChanged = this.selectedConversation()?.id !== selected.id;
          this.selectedConversation.set(selected);
          if (selectionChanged || this.messages().length === 0) {
            this.messages.set([]);
            this.loadMessages(selected.id);
          }
        } else {
          this.selectedConversation.set(null);
          this.messages.set([]);
        }
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  selectConversation(conversation: ChatConversationDto): void {
    this.selectedConversation.set(conversation);
    this.messages.set([]);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { conversation: conversation.id },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
    this.loadMessages(conversation.id);
  }

  loadMessages(conversationId: string, showLoading = true): void {
    if (showLoading) this.loadingMessages.set(true);
    this.service.getMessages(conversationId).pipe(
      finalize(() => this.loadingMessages.set(false))
    ).subscribe({
      next: (result) => {
        this.messages.set(result.items);
        this.service.markRead(conversationId).subscribe({ error: () => undefined });
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  send(): void {
    const selected = this.selectedConversation();
    if (!selected || this.form.invalid) return;

    const content = this.form.controls.content.value.trim();
    if (!content) {
      this.error.set('Message cannot be empty.');
      return;
    }

    this.sending.set(true);
    this.error.set('');
    this.service.send(selected.id, content).pipe(
      finalize(() => this.sending.set(false))
    ).subscribe({
      next: (message) => {
        this.messages.update((items) => [...items, message]);
        this.form.reset({ content: '' });
        this.loadConversations(false);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  initials(name: string): string {
    return name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  }
}
