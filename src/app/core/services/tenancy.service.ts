import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PagedResult, RequestTenancyEndRequest, TenancyDto } from '../../models/api.models';

@Injectable({ providedIn: 'root' })
export class TenancyService {
  private readonly http = inject(HttpClient);

  getMine(page = 1, pageSize = 100): Observable<PagedResult<TenancyDto>> {
    return this.http.get<PagedResult<TenancyDto>>(`${environment.apiBaseUrl}/tenancies/mine`, {
      params: { page, pageSize }
    });
  }

  confirm(id: string): Observable<TenancyDto> {
    return this.action(id, 'confirm');
  }

  activate(id: string): Observable<TenancyDto> {
    return this.action(id, 'activate');
  }

  cancelPending(id: string): Observable<TenancyDto> {
    return this.action(id, 'cancel-pending');
  }

  requestEnd(id: string, request: RequestTenancyEndRequest): Observable<TenancyDto> {
    return this.http.post<TenancyDto>(`${environment.apiBaseUrl}/tenancies/${id}/request-end`, request);
  }

  cancelEndRequest(id: string): Observable<TenancyDto> {
    return this.action(id, 'cancel-end-request');
  }

  confirmEnd(id: string): Observable<TenancyDto> {
    return this.action(id, 'confirm-end');
  }

  completeEnd(id: string): Observable<TenancyDto> {
    return this.action(id, 'complete-end');
  }

  private action(id: string, action: string): Observable<TenancyDto> {
    return this.http.post<TenancyDto>(`${environment.apiBaseUrl}/tenancies/${id}/${action}`, {});
  }
}
