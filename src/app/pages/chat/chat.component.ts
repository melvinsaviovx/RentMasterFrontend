import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, ViewChild, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, interval } from 'rxjs';
import { ChatService } from '../../core/services/chat.service';
import { AuthService } from '../../core/services/auth.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { ChatConversationDto, ChatMessageDto } from '../../models/api.models';
import { AppIconComponent } from '../../shared/app-icon.component';

@Component({
  selector: 'app-chat',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule, RouterLink, AppIconComponent],
  template: `
    <header class="page-header message-page-header">
      <div>
        <span class="eyebrow">Private property conversations</span>
        <h1>Messages</h1>
        <p>Keep property enquiries, application decisions and tenancy updates in the conversation where they belong.</p>
      </div>
    </header>

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }

    <section class="chat-shell panel" [class.has-selection]="!!selectedConversation()">
      <aside class="conversation-list" aria-label="Conversations">
        <div class="conversation-list-heading">
          <div><span class="eyebrow">Inbox</span><h2>Conversations</h2></div>
          <button class="icon-button light" type="button" aria-label="Refresh conversations" [disabled]="refreshingConversations()" (click)="loadConversations(false)">
            <span [class.spinning]="refreshingConversations()"><app-icon name="refresh" /></span>
          </button>
        </div>

        <div class="conversation-search">
          <label>
            <span class="sr-only">Search conversations</span>
            <app-icon class="conversation-search-icon" name="search" />
            <input
              type="search"
              autocomplete="off"
              placeholder="Search by person or property"
              [value]="conversationSearch()"
              (input)="conversationSearch.set($any($event.target).value)">
          </label>
          @if (conversationSearch()) {
            <button type="button" aria-label="Clear conversation search" (click)="conversationSearch.set('')"><app-icon name="close" /></button>
          }
        </div>

        @if (loadingConversations()) {
          <div class="chat-list-state"><span class="spinner"></span><p>Loading conversations…</p></div>
        } @else if (conversations().length === 0) {
          <div class="chat-list-state chat-guided-empty">
            <span class="chat-empty-icon" aria-hidden="true"><app-icon name="mail" /></span>
            <h3>{{ emptyConversationTitle() }}</h3>
            <p>{{ emptyConversationMessage() }}</p>
            <a class="button primary small" [routerLink]="emptyConversationRoute()">{{ emptyConversationAction() }}</a>
          </div>
        } @else if (filteredConversations().length === 0) {
          <div class="chat-list-state compact-state"><h3>No matching conversation</h3><p>Try a different person, profile code or property name.</p></div>
        } @else {
          <div class="conversation-scroll">
            @for (conversation of filteredConversations(); track conversation.id) {
              <button
                type="button"
                class="conversation-item"
                [class.active]="selectedConversation()?.id === conversation.id"
                [attr.aria-current]="selectedConversation()?.id === conversation.id ? 'true' : null"
                (click)="selectConversation(conversation)">
                <span class="avatar">{{ initials(conversation.counterpartyDisplayName) }}</span>
                <span class="conversation-copy">
                  <span class="conversation-row">
                    <strong>{{ conversation.counterpartyDisplayName }}</strong>
                    <small>{{ conversationTimeLabel(conversation.lastMessageAtUtc) }}</small>
                  </span>
                  <span class="conversation-property">{{ conversation.propertyTitle }}</span>
                  <span class="conversation-preview">{{ conversation.lastMessagePreview || 'No messages yet' }}</span>
                </span>
                @if (conversation.unreadCount > 0) {
                  <span class="unread-count" [attr.aria-label]="conversation.unreadCount + ' unread messages'">{{ conversation.unreadCount > 99 ? '99+' : conversation.unreadCount }}</span>
                }
              </button>
            }
          </div>
        }
      </aside>

      <div class="chat-panel">
        @if (selectedConversation(); as conversation) {
          <header class="chat-header">
            <button class="mobile-chat-back" type="button" aria-label="Back to conversations" (click)="clearSelection()"><app-icon name="arrow-left" /></button>
            <div class="avatar large">{{ initials(conversation.counterpartyDisplayName) }}</div>
            <div class="chat-contact">
              <div class="chat-contact-line">
                <strong>{{ conversation.counterpartyDisplayName }}</strong>
                <span class="chat-context-chip">{{ conversationContext(conversation) }}</span>
              </div>
              <span>{{ conversation.propertyTitle }}</span>
              <small class="chat-presence" [class.online]="isOnline(conversation.counterpartyLastSeenAtUtc)">
                <i></i>{{ presenceLabel(conversation.counterpartyLastSeenAtUtc) }}
                <b>·</b> Profile {{ conversation.counterpartyProfileCode }}
              </small>
            </div>
            <a class="button ghost small" [routerLink]="['/properties', conversation.propertyId]">View property</a>
          </header>

          <div
            #messageViewport
            class="message-area"
            aria-live="polite"
            [attr.aria-busy]="loadingMessages()"
            (scroll)="onMessageScroll()">
            @if (loadingMessages()) {
              <div class="chat-list-state"><span class="spinner"></span><p>Loading conversation…</p></div>
            } @else {
              @if (hasEarlierMessages()) {
                <button class="load-earlier" type="button" [disabled]="loadingEarlier()" (click)="loadEarlier()">
                  {{ loadingEarlier() ? 'Loading…' : 'Load earlier messages' }}
                </button>
              }

              @if (messages().length === 0) {
                <div class="chat-list-state"><span class="chat-empty-icon" aria-hidden="true"><app-icon name="mail" /></span><h3>Start the conversation</h3><p>Ask about availability, visits, house rules or the application. Keep personal document numbers out of chat.</p></div>
              } @else {
                @for (message of messages(); track message.id; let index = $index) {
                  @if (showDateDivider(index)) {
                    <div class="message-date-divider"><span>{{ messageDateLabel(message.createdAtUtc) }}</span></div>
                  }

                  @if (message.isSystemMessage) {
                    <div class="system-message">
                      <span>{{ message.content }}</span>
                      <small>{{ message.createdAtUtc | date:'shortTime' }}</small>
                    </div>
                  } @else {
                    <article class="message-bubble" [class.mine]="message.isMine">
                      @if (!message.isMine) { <strong>{{ message.senderDisplayName }}</strong> }
                      <p>{{ message.content }}</p>
                      <footer>
                        <time [attr.datetime]="message.createdAtUtc">{{ message.createdAtUtc | date:'shortTime' }}</time>
                        @if (message.isMine) {
                          <span class="message-delivery" [class.read]="!!message.readAtUtc">
                            <b class="delivery-ticks">{{ message.deliveredAtUtc ? '✓✓' : '✓' }}</b>
                            <span>{{ message.readAtUtc ? 'Read' : (message.deliveredAtUtc ? 'Delivered' : 'Sent') }}</span>
                          </span>
                        }
                      </footer>
                    </article>
                  }
                }
              }
            }

          </div>

          @if (showScrollButton()) {
            <button class="scroll-latest" type="button" (click)="scrollToBottom(true)"><span>Latest messages</span><app-icon name="arrow-down" /></button>
          }

          <form class="message-composer" [formGroup]="form" (ngSubmit)="send()">
            <label class="field composer-field">
              <span class="sr-only">Message</span>
              <textarea
                rows="2"
                maxlength="2000"
                formControlName="content"
                placeholder="Write a message"
                (keydown)="onComposerKeydown($event)"></textarea>
              <small class="composer-help">Enter to send · Shift+Enter for a new line · {{ form.controls.content.value.length }}/2000</small>
            </label>
            <button class="button primary send-button" type="submit" [disabled]="sending() || !canSend()">
              <app-icon name="send" />
              <span>{{ sending() ? 'Sending…' : 'Send' }}</span>
            </button>
          </form>
        } @else {
          <div class="chat-welcome">
            <span class="chat-empty-icon" aria-hidden="true"><app-icon name="messages" /></span>
            @if (conversations().length === 0) {
              <h2>{{ emptyConversationTitle() }}</h2>
              <p>{{ emptyConversationMessage() }}</p>
              <a class="button primary" [routerLink]="emptyConversationRoute()">{{ emptyConversationAction() }}</a>
            } @else {
              <h2>Select a conversation</h2>
              <p>Choose a property conversation to review messages and tenancy activity.</p>
            }
          </div>
        }
      </div>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ChatComponent {
  @ViewChild('messageViewport') private messageViewport?: ElementRef<HTMLElement>;

  private readonly service = inject(ChatService);
  readonly auth = inject(AuthService);
  private readonly errors = inject(ErrorMessageService);
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private conversationRequestActive = false;
  private messageRequestActive = false;
  private readonly messagePageSize = 50;

  readonly conversations = signal<ChatConversationDto[]>([]);
  readonly conversationSearch = signal('');
  readonly filteredConversations = computed(() => {
    const query = this.conversationSearch().trim().toLowerCase();
    if (!query) return this.conversations();
    return this.conversations().filter((item) =>
      item.counterpartyDisplayName.toLowerCase().includes(query) ||
      item.counterpartyProfileCode.toLowerCase().includes(query) ||
      item.propertyTitle.toLowerCase().includes(query));
  });
  readonly selectedConversation = signal<ChatConversationDto | null>(null);
  readonly messages = signal<ChatMessageDto[]>([]);
  readonly loadingConversations = signal(true);
  readonly refreshingConversations = signal(false);
  readonly loadingMessages = signal(false);
  readonly loadingEarlier = signal(false);
  readonly sending = signal(false);
  readonly error = signal('');
  readonly messagePage = signal(1);
  readonly messageTotal = signal(0);
  readonly showScrollButton = signal(false);
  readonly form = this.fb.nonNullable.group({
    content: ['', [Validators.required, Validators.maxLength(2000)]]
  });

  readonly hasEarlierMessages = computed(() => this.messages().length < this.messageTotal());

  constructor() {
    this.loadConversations();
    interval(8000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.loadConversations(false);
      const selected = this.selectedConversation();
      if (selected) this.loadMessages(selected.id, 1, false, false);
    });
  }


  emptyConversationTitle(): string {
    return this.auth.primaryRole() === 'Owner'
      ? 'No tenant conversations yet'
      : 'No property conversations yet';
  }

  emptyConversationMessage(): string {
    return this.auth.primaryRole() === 'Owner'
      ? 'A conversation will appear when a tenant messages you or applies for one of your published properties.'
      : 'Open an available home and select Message owner. The same conversation continues through the application and tenancy.';
  }

  emptyConversationAction(): string {
    return this.auth.primaryRole() === 'Owner' ? 'View my properties' : 'Find a home';
  }

  emptyConversationRoute(): string {
    return this.auth.primaryRole() === 'Owner' ? '/owner/properties' : '/properties/search';
  }

  canSend(): boolean {
    return !!this.form.controls.content.value.trim() && this.form.valid;
  }

  loadConversations(showInitialLoading = true): void {
    if (this.conversationRequestActive) return;
    this.conversationRequestActive = true;
    if (showInitialLoading) this.loadingConversations.set(true);
    else this.refreshingConversations.set(true);

    this.service.getConversations(1, 100).pipe(finalize(() => {
      this.conversationRequestActive = false;
      this.loadingConversations.set(false);
      this.refreshingConversations.set(false);
    })).subscribe({
      next: (result) => {
        this.error.set('');
        this.conversations.set(result.items);
        const requestedId = this.selectedConversation()?.id ?? this.route.snapshot.queryParamMap.get('conversation');
        const selected = requestedId ? result.items.find((item) => item.id === requestedId) ?? null : null;

        if (selected) {
          const changed = this.selectedConversation()?.id !== selected.id;
          this.selectedConversation.set(selected);
          if (changed) {
            this.messages.set([]);
            this.messagePage.set(1);
            this.loadMessages(selected.id, 1, true, false);
          }
        } else if (!requestedId && result.items.length > 0 && window.innerWidth > 720) {
          this.selectConversation(result.items[0]);
        } else if (requestedId && !selected) {
          this.clearSelection(false);
        }
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  selectConversation(conversation: ChatConversationDto): void {
    const changed = this.selectedConversation()?.id !== conversation.id;
    this.selectedConversation.set(conversation);
    this.conversations.update((items) => items.map((item) => item.id === conversation.id ? { ...item, unreadCount: 0 } : item));
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { conversation: conversation.id },
      queryParamsHandling: 'merge',
      replaceUrl: true
    });

    if (changed) {
      this.messages.set([]);
      this.messagePage.set(1);
      this.messageTotal.set(0);
      this.loadMessages(conversation.id, 1, true, false);
    }
  }

  clearSelection(updateUrl = true): void {
    this.selectedConversation.set(null);
    this.messages.set([]);
    this.messageTotal.set(0);
    if (updateUrl) {
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { conversation: null },
        queryParamsHandling: 'merge',
        replaceUrl: true
      });
    }
  }

  loadMessages(conversationId: string, page = 1, showLoading = true, prepend = false): void {
    if (this.messageRequestActive || this.selectedConversation()?.id !== conversationId) return;
    this.messageRequestActive = true;
    if (showLoading) this.loadingMessages.set(true);
    if (prepend) this.loadingEarlier.set(true);

    const nearBottom = this.isNearBottom();
    const previousMessageIds = new Set(this.messages().map((message) => message.id));
    const previousScrollHeight = this.messageViewport?.nativeElement.scrollHeight ?? 0;
    this.service.getMessages(conversationId, page, this.messagePageSize).pipe(finalize(() => {
      this.messageRequestActive = false;
      this.loadingMessages.set(false);
      this.loadingEarlier.set(false);
    })).subscribe({
      next: (result) => {
        if (this.selectedConversation()?.id !== conversationId) return;
        this.error.set('');
        this.messageTotal.set(result.totalCount);
        this.messagePage.set(Math.max(this.messagePage(), page));

        const merged = new Map<string, ChatMessageDto>();
        for (const message of this.messages()) merged.set(message.id, message);
        for (const message of result.items) merged.set(message.id, message);
        const mergedMessages = [...merged.values()].sort((a, b) =>
          new Date(a.createdAtUtc).getTime() - new Date(b.createdAtUtc).getTime());
        const hasNewIncomingMessage = mergedMessages.some((message) =>
          !previousMessageIds.has(message.id) && !message.isMine && !message.isSystemMessage);
        this.messages.set(mergedMessages);

        this.service.markRead(conversationId).subscribe({ error: () => undefined });
        this.conversations.update((items) => items.map((item) => item.id === conversationId ? { ...item, unreadCount: 0 } : item));
        if (prepend) {
          this.preserveScrollPosition(previousScrollHeight);
        } else if (showLoading || nearBottom) {
          this.scrollToBottom(false);
        } else if (hasNewIncomingMessage) {
          this.showScrollButton.set(true);
        }
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  loadEarlier(): void {
    const selected = this.selectedConversation();
    if (!selected || !this.hasEarlierMessages()) return;
    this.loadMessages(selected.id, this.messagePage() + 1, false, true);
  }

  send(): void {
    const selected = this.selectedConversation();
    const content = this.form.controls.content.value.trim();
    if (!selected || !content || this.form.invalid || this.sending()) return;

    this.sending.set(true);
    this.error.set('');
    this.service.send(selected.id, content).pipe(finalize(() => this.sending.set(false))).subscribe({
      next: (message) => {
        this.messages.update((items) => [...items, message]);
        this.messageTotal.update((count) => count + 1);
        this.form.reset({ content: '' });
        this.loadConversations(false);
        this.scrollToBottom(true);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  onComposerKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.send();
    }
  }

  onMessageScroll(): void {
    this.showScrollButton.set(!this.isNearBottom());
  }

  scrollToBottom(smooth: boolean): void {
    setTimeout(() => {
      const element = this.messageViewport?.nativeElement;
      if (!element) return;
      element.scrollTo({ top: element.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
      this.showScrollButton.set(false);
    });
  }

  showDateDivider(index: number): boolean {
    if (index === 0) return true;
    const current = this.localDateKey(this.messages()[index].createdAtUtc);
    const previous = this.localDateKey(this.messages()[index - 1].createdAtUtc);
    return current !== previous;
  }

  messageDateLabel(value: string): string {
    const date = new Date(value);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    const key = this.localDateKey(value);
    if (key === this.localDateKey(today.toISOString())) return 'Today';
    if (key === this.localDateKey(yesterday.toISOString())) return 'Yesterday';
    return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
  }


  conversationContext(conversation: ChatConversationDto): string {
    if (conversation.tenancyId) return 'Tenancy';
    if (conversation.rentalApplicationId) return 'Application';
    return 'Property enquiry';
  }

  conversationTimeLabel(value: string | null): string {
    if (!value) return '';
    const date = new Date(value);
    const today = new Date();
    if (this.localDateKey(value) === this.localDateKey(today.toISOString())) {
      return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(date);
    }
    return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' }).format(date);
  }

  isOnline(value: string | null): boolean {
    if (!value) return false;
    return Date.now() - new Date(value).getTime() <= 90_000;
  }

  presenceLabel(value: string | null): string {
    if (!value) return 'Last seen unavailable';
    if (this.isOnline(value)) return 'Online';

    const date = new Date(value);
    const now = new Date();
    if (this.localDateKey(value) === this.localDateKey(now.toISOString())) {
      return `Last seen today at ${new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(date)}`;
    }

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (this.localDateKey(value) === this.localDateKey(yesterday.toISOString())) {
      return `Last seen yesterday at ${new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(date)}`;
    }

    return `Last seen ${new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(date)}`;
  }

  initials(name: string): string {
    return name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'RM';
  }


  private preserveScrollPosition(previousScrollHeight: number): void {
    setTimeout(() => {
      const element = this.messageViewport?.nativeElement;
      if (!element) return;
      element.scrollTop += element.scrollHeight - previousScrollHeight;
    });
  }

  private isNearBottom(): boolean {
    const element = this.messageViewport?.nativeElement;
    if (!element) return true;
    return element.scrollHeight - element.scrollTop - element.clientHeight < 90;
  }

  private localDateKey(value: string): string {
    const date = new Date(value);
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  }
}
