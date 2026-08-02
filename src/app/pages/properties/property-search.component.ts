import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PropertyService } from '../../core/services/property.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { PublicPropertyDto } from '../../models/api.models';

@Component({
  selector: 'app-property-search',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe],
  template: `
    <header class="page-header">
      <div><span class="eyebrow">Tenant marketplace</span><h1>Find a home</h1><p>Browse published properties. Exact street addresses remain private until the rental process progresses.</p></div>
    </header>

    <section class="panel search-panel">
      <form [formGroup]="form" (ngSubmit)="search(1)" class="search-form">
        <label class="field"><span>City</span><input formControlName="city" placeholder="Chennai"></label>
        <label class="field"><span>Locality</span><input formControlName="locality" placeholder="Thoraipakkam"></label>
        <label class="field"><span>Maximum rent</span><input type="number" min="0" formControlName="maximumRent" placeholder="25000"></label>
        <label class="field"><span>Minimum bedrooms</span><input type="number" min="1" formControlName="minimumBedrooms" placeholder="1"></label>
        <button class="button primary" type="submit" [disabled]="loading()">{{ loading() ? 'Searching…' : 'Search' }}</button>
        <button class="button ghost" type="button" (click)="clear()">Clear</button>
      </form>
    </section>

    @if (error()) { <div class="alert error">{{ error() }}</div> }

    <div class="results-heading">
      <div><strong>{{ totalCount() }}</strong> properties found</div>
      <span>Page {{ page() }}</span>
    </div>

    @if (loading()) {
      <div class="loading-state"><span class="spinner"></span><p>Finding available homes…</p></div>
    } @else if (properties().length === 0) {
      <section class="empty-state"><span>⌕</span><h2>No matching properties</h2><p>Try removing a filter or increasing your maximum rent.</p></section>
    } @else {
      <section class="property-grid">
        @for (property of properties(); track property.id) {
          <article class="property-card">
            <div class="property-cover"><span>{{ property.bedrooms }} BHK</span><b>⌂</b></div>
            <div class="property-body">
              <div class="property-price">{{ property.monthlyRent | currency:'INR':'symbol':'1.0-0' }}<small>/month</small></div>
              <h2>{{ property.title }}</h2>
              <p class="location">{{ property.locality }}, {{ property.city }}, {{ property.state }} {{ property.postalCode }}</p>
              <div class="property-features"><span>◫ {{ property.bedrooms }} bedrooms</span><span>◩ {{ property.bathrooms }} bathrooms</span></div>
              <div class="property-footer"><span>Deposit: {{ property.securityDeposit | currency:'INR':'symbol':'1.0-0' }}</span><a [routerLink]="['/properties', property.id]">View details →</a></div>
            </div>
          </article>
        }
      </section>
      <div class="pagination">
        <button class="button secondary" type="button" [disabled]="page() <= 1" (click)="search(page() - 1)">Previous</button>
        <span>Page {{ page() }} of {{ totalPages() }}</span>
        <button class="button secondary" type="button" [disabled]="page() >= totalPages()" (click)="search(page() + 1)">Next</button>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PropertySearchComponent {
  private readonly service = inject(PropertyService);
  private readonly errors = inject(ErrorMessageService);
  private readonly fb = inject(FormBuilder);

  readonly form = this.fb.group({
    city: this.fb.nonNullable.control(''),
    locality: this.fb.nonNullable.control(''),
    maximumRent: this.fb.control<number | null>(null),
    minimumBedrooms: this.fb.control<number | null>(null)
  });
  readonly properties = signal<PublicPropertyDto[]>([]);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly page = signal(1);
  readonly pageSize = 12;
  readonly totalCount = signal(0);

  constructor() { this.search(1); }

  totalPages(): number { return Math.max(1, Math.ceil(this.totalCount() / this.pageSize)); }

  search(page: number): void {
    this.loading.set(true);
    this.error.set('');
    const value = this.form.getRawValue();
    this.service.search({ ...value, page, pageSize: this.pageSize }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (result) => { this.properties.set(result.items); this.page.set(result.page); this.totalCount.set(result.totalCount); },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  clear(): void { this.form.reset(); this.search(1); }
}
