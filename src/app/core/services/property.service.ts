import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CreatePropertyRequest,
  OwnerPropertyDto,
  PagedResult,
  PropertySearchParams,
  PublicPropertyDetailsDto,
  PublicPropertyDto,
  UpdatePropertyRequest,
  PropertyPhotoDto
} from '../../models/api.models';

@Injectable({ providedIn: 'root' })
export class PropertyService {
  private readonly http = inject(HttpClient);

  search(filters: PropertySearchParams): Observable<PagedResult<PublicPropertyDto>> {
    let params = new HttpParams()
      .set('page', filters.page ?? 1)
      .set('pageSize', filters.pageSize ?? 20);

    if (filters.city?.trim()) params = params.set('city', filters.city.trim());
    if (filters.locality?.trim()) params = params.set('locality', filters.locality.trim());
    if (filters.maximumRent != null) params = params.set('maximumRent', filters.maximumRent);
    if (filters.minimumBedrooms != null) params = params.set('minimumBedrooms', filters.minimumBedrooms);

    return this.http.get<PagedResult<PublicPropertyDto>>(`${environment.apiBaseUrl}/properties/search`, { params });
  }

  getDetails(id: string): Observable<PublicPropertyDetailsDto> {
    return this.http.get<PublicPropertyDetailsDto>(`${environment.apiBaseUrl}/properties/${id}`);
  }

  getMine(page = 1, pageSize = 100): Observable<PagedResult<OwnerPropertyDto>> {
    return this.http.get<PagedResult<OwnerPropertyDto>>(`${environment.apiBaseUrl}/properties/mine`, {
      params: { page, pageSize }
    });
  }

  create(request: CreatePropertyRequest): Observable<OwnerPropertyDto> {
    return this.http.post<OwnerPropertyDto>(`${environment.apiBaseUrl}/properties`, request);
  }

  update(id: string, request: UpdatePropertyRequest): Observable<OwnerPropertyDto> {
    return this.http.put<OwnerPropertyDto>(`${environment.apiBaseUrl}/properties/${id}`, request);
  }

  uploadPhoto(propertyId: string, file: File): Observable<PropertyPhotoDto> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http.post<PropertyPhotoDto>(`${environment.apiBaseUrl}/properties/${propertyId}/photos`, form);
  }

  deletePhoto(propertyId: string, photoId: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiBaseUrl}/properties/${propertyId}/photos/${photoId}`);
  }

  getPhoto(propertyId: string, photoId: string): Observable<Blob> {
    return this.http.get(`${environment.apiBaseUrl}/properties/${propertyId}/photos/${photoId}`, { responseType: 'blob' });
  }

  photoUrl(propertyId: string, photoId: string): string {
    return `${environment.apiBaseUrl}/properties/${propertyId}/photos/${photoId}`;
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${environment.apiBaseUrl}/properties/${id}`);
  }
}
