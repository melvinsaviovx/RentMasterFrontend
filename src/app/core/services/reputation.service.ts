import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ReputationProfileDto } from '../../models/api.models';

@Injectable({ providedIn: 'root' })
export class ReputationService {
  private readonly http = inject(HttpClient);

  getMine(page = 1, pageSize = 20): Observable<ReputationProfileDto> {
    return this.http.get<ReputationProfileDto>(`${environment.apiBaseUrl}/reputation/me`, {
      params: { page, pageSize }
    });
  }

  getByCode(profileCode: string, page = 1, pageSize = 20): Observable<ReputationProfileDto> {
    return this.http.get<ReputationProfileDto>(
      `${environment.apiBaseUrl}/reputation/${encodeURIComponent(profileCode.trim())}`,
      { params: { page, pageSize } }
    );
  }
}
