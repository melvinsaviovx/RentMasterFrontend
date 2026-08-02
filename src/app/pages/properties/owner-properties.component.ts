import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PropertyService } from '../../core/services/property.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { OwnerPropertyDto, PropertyStatus } from '../../models/api.models';
import { propertyStatusLabel, statusClass } from '../../shared/status-labels';

@Component({
  selector: 'app-owner-properties',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  template: `
    <header class="page-header">
      <div><span class="eyebrow">Owner inventory</span><h1>My properties</h1><p>Create and manage every house linked to your owner account.</p></div>
      <a class="button primary" routerLink="/owner/properties/new">+ Add property</a>
    </header>
    @if (error()) { <div class="alert error">{{ error() }}</div> }
    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Loading properties…</p></div>
    } @else if (properties().length === 0) {
      <section class="empty-state"><span>⌂</span><h2>No properties yet</h2><p>Complete KYC, then create your first rental property.</p><a class="button primary" routerLink="/owner/properties/new">Create property</a></section>
    } @else {
      <section class="table-panel panel">
        <div class="table-wrap"><table><thead><tr><th>Property</th><th>Rent</th><th>Configuration</th><th>Status</th><th class="actions-cell">Actions</th></tr></thead><tbody>
          @for (property of properties(); track property.id) {
            <tr><td><strong>{{ property.title }}</strong><small>{{ property.addressLine1 }}, {{ property.locality }}, {{ property.city }}</small></td><td><strong>{{ property.monthlyRent | currency:'INR':'symbol':'1.0-0' }}</strong><small>Deposit {{ property.securityDeposit | currency:'INR':'symbol':'1.0-0' }}</small></td><td>{{ property.bedrooms }} bed · {{ property.bathrooms }} bath</td><td><span [class]="badgeClass(property.status)">{{ label(property.status) }}</span></td><td class="actions-cell"><a class="text-button" [routerLink]="['/owner/properties', property.id, 'applications']">Applicants</a><a class="text-button" [routerLink]="['/owner/properties', property.id, 'edit']">Edit</a><button class="text-button danger-text" type="button" (click)="remove(property)">Delete</button></td></tr>
          }
        </tbody></table></div>
      </section>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OwnerPropertiesComponent {
  private readonly service = inject(PropertyService);
  private readonly errors = inject(ErrorMessageService);
  readonly properties = signal<OwnerPropertyDto[]>([]);
  readonly loading = signal(true);
  readonly error = signal('');

  constructor() { this.load(); }
  label(status: PropertyStatus): string { return propertyStatusLabel[status]; }
  badgeClass(status: PropertyStatus): string { return statusClass(propertyStatusLabel[status]); }

  remove(property: OwnerPropertyDto): void {
    if (!confirm(`Delete "${property.title}"? This is a soft delete and is blocked when an open tenancy exists.`)) return;
    this.service.delete(property.id).subscribe({ next: () => this.load(), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) });
  }

  private load(): void {
    this.loading.set(true);
    this.service.getMine().pipe(finalize(() => this.loading.set(false))).subscribe({ next: (result) => this.properties.set(result.items), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) });
  }
}
