import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  IdentityDocumentDto,
  IdentityDocumentType,
  PagedResult,
  PendingIdentityDocumentDto,
  VerifiedIdentityUserDto,
  VerificationStatusDto
} from '../../models/api.models';

@Injectable({ providedIn: 'root' })
export class VerificationService {
  private readonly http = inject(HttpClient);

  getStatus(): Observable<VerificationStatusDto> {
    return this.http.get<VerificationStatusDto>(`${environment.apiBaseUrl}/verification/status`);
  }

  submitDocument(
    documentType: IdentityDocumentType,
    documentNumber: string,
    file: File,
    consentVersion = '1.0'
  ): Observable<IdentityDocumentDto> {
    const form = new FormData();
    form.append('documentType', String(documentType));
    form.append('documentNumber', documentNumber);
    form.append('consentAccepted', 'true');
    form.append('consentVersion', consentVersion);
    form.append('file', file, file.name);
    return this.http.post<IdentityDocumentDto>(`${environment.apiBaseUrl}/verification/documents`, form);
  }

  getPending(page = 1, pageSize = 20): Observable<PagedResult<PendingIdentityDocumentDto>> {
    return this.http.get<PagedResult<PendingIdentityDocumentDto>>(
      `${environment.apiBaseUrl}/admin/verification/pending`,
      { params: { page, pageSize } }
    );
  }

  getVerifiedUsers(page = 1, pageSize = 100): Observable<PagedResult<VerifiedIdentityUserDto>> {
    return this.http.get<PagedResult<VerifiedIdentityUserDto>>(
      `${environment.apiBaseUrl}/admin/verification/verified-users`,
      { params: { page, pageSize } }
    );
  }

  getDocumentFile(documentId: string): Observable<Blob> {
    return this.http.get(`${environment.apiBaseUrl}/admin/verification/${documentId}/file`, {
      responseType: 'blob'
    });
  }

  decide(documentId: string, approve: boolean, reason: string | null): Observable<void> {
    return this.http.post<void>(
      `${environment.apiBaseUrl}/admin/verification/${documentId}/decision`,
      { approve, reason }
    );
  }
}
