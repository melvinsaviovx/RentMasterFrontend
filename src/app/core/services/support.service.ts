import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CreateSupportTicketRequest, PagedResult, SupportTicketDto, SupportTicketStatus } from '../../models/api.models';

@Injectable({ providedIn: 'root' })
export class SupportService {
  private readonly http = inject(HttpClient);

  create(request: CreateSupportTicketRequest): Observable<SupportTicketDto> {
    return this.http.post<SupportTicketDto>(`${environment.apiBaseUrl}/support`, request);
  }

  getMine(page = 1, pageSize = 50): Observable<PagedResult<SupportTicketDto>> {
    return this.http.get<PagedResult<SupportTicketDto>>(`${environment.apiBaseUrl}/support/mine`, { params: { page, pageSize } });
  }

  getAll(page = 1, pageSize = 100): Observable<PagedResult<SupportTicketDto>> {
    return this.http.get<PagedResult<SupportTicketDto>>(`${environment.apiBaseUrl}/admin/support`, { params: { page, pageSize } });
  }

  decide(id: string, status: SupportTicketStatus, reply: string): Observable<SupportTicketDto> {
    return this.http.post<SupportTicketDto>(`${environment.apiBaseUrl}/admin/support/${id}/decision`, { status, reply });
  }
}
