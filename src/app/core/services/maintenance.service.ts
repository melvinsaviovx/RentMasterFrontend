import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CreateMaintenanceRequest,
  CreateMaintenanceStaffRequest,
  MaintenanceRequestDto,
  MaintenanceRequestStatus,
  MaintenanceStaffDto,
  PagedResult
} from '../../models/api.models';

@Injectable({ providedIn: 'root' })
export class MaintenanceService {
  private readonly http = inject(HttpClient);

  create(request: CreateMaintenanceRequest): Observable<MaintenanceRequestDto> {
    return this.http.post<MaintenanceRequestDto>(`${environment.apiBaseUrl}/maintenance`, request);
  }

  getMine(page = 1, pageSize = 50): Observable<PagedResult<MaintenanceRequestDto>> {
    return this.http.get<PagedResult<MaintenanceRequestDto>>(
      `${environment.apiBaseUrl}/maintenance`,
      { params: { page, pageSize } }
    );
  }

  getStaff(): Observable<MaintenanceStaffDto[]> {
    return this.http.get<MaintenanceStaffDto[]>(`${environment.apiBaseUrl}/maintenance/staff`);
  }

  createStaff(request: CreateMaintenanceStaffRequest): Observable<MaintenanceStaffDto> {
    return this.http.post<MaintenanceStaffDto>(`${environment.apiBaseUrl}/maintenance/staff`, request);
  }

  assign(id: string, maintenanceUserId: string): Observable<MaintenanceRequestDto> {
    return this.http.post<MaintenanceRequestDto>(
      `${environment.apiBaseUrl}/maintenance/${id}/assign`,
      { maintenanceUserId }
    );
  }

  updateStatus(id: string, status: MaintenanceRequestStatus, note: string | null): Observable<MaintenanceRequestDto> {
    return this.http.post<MaintenanceRequestDto>(
      `${environment.apiBaseUrl}/maintenance/${id}/status`,
      { status, note }
    );
  }
}
