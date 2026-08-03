import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PropertyService } from '../../core/services/property.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { OwnerPropertyDto, PropertyStatus } from '../../models/api.models';
import { propertyStatusLabel, statusClass } from '../../shared/status-labels';
import { ActionDialogComponent } from '../../shared/action-dialog.component';
import { AppIconComponent } from '../../shared/app-icon.component';
import { PropertyPhotoComponent } from '../../shared/property-photo.component';

@Component({
  selector: 'app-owner-properties',
  standalone: true,
  imports: [RouterLink, CurrencyPipe, ActionDialogComponent, AppIconComponent, PropertyPhotoComponent],
  template: `
    <header class="page-header">
      <div><span class="eyebrow">Property portfolio</span><h1>My properties</h1><p>Create, publish and manage every rental property linked to your account.</p></div>
      <a class="button primary" routerLink="/owner/properties/new">Add property</a>
    </header>

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading properties…</p></div>
    } @else if (properties().length === 0) {
      <section class="empty-state"><span aria-hidden="true"><app-icon name="property" /></span><h2>No properties yet</h2><p>Add your first property after completing identity verification.</p><a class="button primary" routerLink="/owner/properties/new">Add property</a></section>
    } @else {
      <section class="table-panel panel property-table-panel">
        <div class="table-wrap">
          <table class="property-table">
            <thead><tr><th>Property</th><th>Rent and deposit</th><th>Configuration</th><th>Status</th><th class="actions-cell">Actions</th></tr></thead>
            <tbody>
              @for (property of properties(); track property.id) {
                <tr>
                  <td data-label="Property"><div class="owner-property-cell">@if(property.coverPhotoId){<app-property-photo [propertyId]="property.id" [photoId]="property.coverPhotoId!" [alt]="property.title" />}@else{<span class="owner-photo-fallback">No photo</span>}<div><strong>{{ property.title }}</strong><small>{{ property.addressLine1 }}, {{ property.locality }}, {{ property.city }}</small><small>{{ property.photoCount }} {{ property.photoCount === 1 ? 'photo' : 'photos' }}</small></div></div></td>
                  <td data-label="Rent and deposit"><strong>{{ property.monthlyRent | currency:'INR':'symbol':'1.0-0' }}/month</strong><small>Deposit {{ property.securityDeposit | currency:'INR':'symbol':'1.0-0' }}</small></td>
                  <td data-label="Configuration">{{ property.bedrooms }} {{ property.bedrooms === 1 ? 'bedroom' : 'bedrooms' }} · {{ property.bathrooms }} {{ property.bathrooms === 1 ? 'bathroom' : 'bathrooms' }}</td>
                  <td data-label="Status">
                    <span [class]="badgeClass(property.status)">{{ label(property.status) }}</span>
                    <small class="property-visibility-note">{{ visibilityMessage(property) }}</small>
                  </td>
                  <td class="actions-cell" data-label="Actions">
                    <a class="text-button" [routerLink]="['/owner/properties', property.id, 'applications']">Applications</a>
                    <a class="text-button" [routerLink]="['/owner/properties', property.id, 'edit']">Edit</a>
                    @if (property.status !== PropertyStatus.Inactive) {
                      <button class="text-button danger-text" type="button" (click)="propertyToDelete.set(property)">Remove</button>
                    } @else {
                      <span class="muted">Inactive</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }

    <app-action-dialog
      [open]="!!propertyToDelete()"
      eyebrow="Remove property"
      title="Remove this property from your active portfolio?"
      [message]="deleteMessage()"
      confirmLabel="Remove property"
      tone="danger"
      [busy]="removing()"
      busyLabel="Removing…"
      (cancelled)="propertyToDelete.set(null)"
      (confirmed)="confirmDelete()" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OwnerPropertiesComponent {
  readonly PropertyStatus = PropertyStatus;
  private readonly service = inject(PropertyService);
  private readonly errors = inject(ErrorMessageService);
  readonly properties = signal<OwnerPropertyDto[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');
  readonly removing = signal(false);
  readonly propertyToDelete = signal<OwnerPropertyDto | null>(null);

  constructor() { this.load(); }

  label(status: PropertyStatus): string { return propertyStatusLabel[status]; }

  badgeClass(status: PropertyStatus): string { return statusClass(propertyStatusLabel[status]); }

  visibilityMessage(property: OwnerPropertyDto): string {
    if (property.status === PropertyStatus.Published) return 'Visible in Find a home';
    if (property.status === PropertyStatus.Reserved) return 'Reserved for an accepted tenant';
    if (property.status === PropertyStatus.Occupied) return 'Linked to an active tenancy';
    if (property.status === PropertyStatus.Inactive) return 'Hidden from tenants';
    return property.photoCount === 0
      ? 'Add at least one photo, then publish'
      : 'Ready to publish from Edit';
  }

  deleteMessage(): string {
    const property = this.propertyToDelete();
    return property
      ? `“${property.title}” will be made inactive and removed from search. Open applications will be closed, and properties with an open tenancy cannot be removed.`
      : '';
  }

  confirmDelete(): void {
    const property = this.propertyToDelete();
    if (!property || this.removing()) return;
    this.error.set('');
    this.removing.set(true);
    this.service.delete(property.id).pipe(finalize(() => this.removing.set(false))).subscribe({
      next: () => {
        this.propertyToDelete.set(null);
        this.load(false);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  private load(showLoading = true): void {
    if (showLoading) this.loading.set(true);
    this.service.getMine().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (result) => {
        this.error.set('');
        this.properties.set(result.items);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }
}
