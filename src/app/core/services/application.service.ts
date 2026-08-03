import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CreateRentalApplicationRequest,
  PagedResult,
  RentalApplicationDto
} from '../../models/api.models';

@Injectable({ providedIn: 'root' })
export class ApplicationService {
  private readonly http = inject(HttpClient);

  apply(propertyId: string, request: CreateRentalApplicationRequest): Observable<RentalApplicationDto> {
    return this.http.post<RentalApplicationDto>(
      `${environment.apiBaseUrl}/properties/${propertyId}/applications`,
      request
    );
  }

  getMine(page = 1, pageSize = 100): Observable<PagedResult<RentalApplicationDto>> {
    return this.http.get<PagedResult<RentalApplicationDto>>(`${environment.apiBaseUrl}/applications/mine`, {
      params: { page, pageSize }
    });
  }

  getForProperty(propertyId: string, page = 1, pageSize = 100): Observable<PagedResult<RentalApplicationDto>> {
    return this.http.get<PagedResult<RentalApplicationDto>>(
      `${environment.apiBaseUrl}/properties/${propertyId}/applications`,
      { params: { page, pageSize } }
    );
  }

  shortlist(id: string, reason: string | null): Observable<RentalApplicationDto> {
    return this.decide(id, 'shortlist', reason);
  }

  accept(id: string, reason: string | null): Observable<RentalApplicationDto> {
    return this.decide(id, 'accept', reason);
  }

  reject(id: string, reason: string | null): Observable<RentalApplicationDto> {
    return this.decide(id, 'reject', reason);
  }

  withdraw(id: string): Observable<RentalApplicationDto> {
    return this.http.post<RentalApplicationDto>(`${environment.apiBaseUrl}/applications/${id}/withdraw`, {});
  }

  private decide(id: string, action: 'shortlist' | 'accept' | 'reject', reason: string | null): Observable<RentalApplicationDto> {
    return this.http.post<RentalApplicationDto>(
      `${environment.apiBaseUrl}/applications/${id}/${action}`,
      { reason }
    );
  }
}
