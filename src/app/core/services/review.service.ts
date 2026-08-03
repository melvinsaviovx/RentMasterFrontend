import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  PagedResult,
  DisputedReviewDto,
  SubmitReviewRequest
} from '../../models/api.models';

@Injectable({ providedIn: 'root' })
export class ReviewService {
  private readonly http = inject(HttpClient);

  submit(request: SubmitReviewRequest): Observable<{ reviewId: string; status: string }> {
    return this.http.post<{ reviewId: string; status: string }>(`${environment.apiBaseUrl}/reviews`, request);
  }

  dispute(reviewId: string, reason: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/reviews/${reviewId}/dispute`, { reason });
  }

  getDisputed(page = 1, pageSize = 20): Observable<PagedResult<DisputedReviewDto>> {
    return this.http.get<PagedResult<DisputedReviewDto>>(`${environment.apiBaseUrl}/admin/reviews/disputed`, {
      params: { page, pageSize }
    });
  }

  resolveDispute(reviewId: string, republish: boolean, resolution: string): Observable<void> {
    return this.http.post<void>(`${environment.apiBaseUrl}/admin/reviews/${reviewId}/resolve-dispute`, {
      republish,
      resolution
    });
  }
}
