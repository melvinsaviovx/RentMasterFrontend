import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ChatConversationDto, ChatMessageDto, PagedResult } from '../../models/api.models';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);

  openForProperty(propertyId: string): Observable<ChatConversationDto> {
    return this.http.post<ChatConversationDto>(
      `${environment.apiBaseUrl}/chat/properties/${propertyId}/open`,
      {}
    );
  }

  getConversations(page = 1, pageSize = 30): Observable<PagedResult<ChatConversationDto>> {
    return this.http.get<PagedResult<ChatConversationDto>>(
      `${environment.apiBaseUrl}/chat/conversations`,
      { params: { page, pageSize } }
    );
  }

  getMessages(conversationId: string, page = 1, pageSize = 100): Observable<PagedResult<ChatMessageDto>> {
    return this.http.get<PagedResult<ChatMessageDto>>(
      `${environment.apiBaseUrl}/chat/conversations/${conversationId}/messages`,
      { params: { page, pageSize } }
    );
  }

  send(conversationId: string, content: string): Observable<ChatMessageDto> {
    return this.http.post<ChatMessageDto>(
      `${environment.apiBaseUrl}/chat/conversations/${conversationId}/messages`,
      { content }
    );
  }

  markRead(conversationId: string): Observable<void> {
    return this.http.post<void>(
      `${environment.apiBaseUrl}/chat/conversations/${conversationId}/read`,
      {}
    );
  }
}
