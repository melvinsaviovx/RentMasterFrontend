import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { PropertyService } from '../../core/services/property.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { OwnerPropertyDto, PropertyStatus } from '../../models/api.models';

@Component({
  selector: 'app-property-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <a class="back-link" routerLink="/owner/properties">← Back to properties</a>
    <header class="page-header"><div><span class="eyebrow">{{ isEdit ? 'Update listing' : 'New listing' }}</span><h1>{{ isEdit ? 'Edit property' : 'Add a property' }}</h1><p>Exact address details are visible only to the owner-facing API.</p></div></header>
    @if (error()) { <div class="alert error">{{ error() }}</div> }
    <form class="panel form-panel" [formGroup]="form" (ngSubmit)="submit()">
      <div class="form-section"><div class="section-number">1</div><div class="section-content"><h2>Property basics</h2><div class="form-grid two"><label class="field span-two"><span>Listing title</span><input formControlName="title" placeholder="Spacious 2 BHK near IT corridor"></label><label class="field"><span>Bedrooms</span><input type="number" min="0" formControlName="bedrooms"></label><label class="field"><span>Bathrooms</span><input type="number" min="0" formControlName="bathrooms"></label></div></div></div>
      <div class="form-section"><div class="section-number">2</div><div class="section-content"><h2>Address</h2><div class="form-grid two"><label class="field span-two"><span>Address line</span><input formControlName="addressLine1" placeholder="Door number and street"></label><label class="field"><span>Locality</span><input formControlName="locality"></label><label class="field"><span>City</span><input formControlName="city"></label><label class="field"><span>State</span><input formControlName="state"></label><label class="field"><span>Postal code</span><input formControlName="postalCode"></label></div></div></div>
      <div class="form-section"><div class="section-number">3</div><div class="section-content"><h2>Pricing and visibility</h2><div class="form-grid two"><label class="field"><span>Monthly rent</span><input type="number" min="0" formControlName="monthlyRent"></label><label class="field"><span>Security deposit</span><input type="number" min="0" formControlName="securityDeposit"></label>
        @if (isEdit) { <label class="field span-two"><span>Status</span><select formControlName="status"><option [ngValue]="PropertyStatus.Draft">Draft</option><option [ngValue]="PropertyStatus.Published">Published</option><option [ngValue]="PropertyStatus.Occupied" disabled>Occupied (tenancy controlled)</option><option [ngValue]="PropertyStatus.Reserved" disabled>Reserved (tenancy controlled)</option><option [ngValue]="PropertyStatus.Inactive">Inactive</option></select><small class="form-hint">Reserved and occupied states are controlled by the tenancy workflow; edit only Draft, Published or Inactive here.</small></label> }
        @else { <label class="check-field span-two"><input type="checkbox" formControlName="publish"><span>Publish immediately after creation</span></label> }
      </div></div></div>
      <div class="form-actions"><a class="button ghost" routerLink="/owner/properties">Cancel</a><button class="button primary" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : (isEdit ? 'Save changes' : 'Create property') }}</button></div>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PropertyFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(PropertyService);
  private readonly errors = inject(ErrorMessageService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly PropertyStatus = PropertyStatus;
  readonly propertyId = this.route.snapshot.paramMap.get('id');
  readonly isEdit = !!this.propertyId;
  readonly saving = signal(false);
  readonly error = signal('');
  private current: OwnerPropertyDto | null = null;

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(160)]], addressLine1: ['', Validators.required], locality: ['', Validators.required], city: ['', Validators.required], state: ['', Validators.required], postalCode: ['', Validators.required], monthlyRent: [0, [Validators.required, Validators.min(1)]], securityDeposit: [0, [Validators.required, Validators.min(0)]], bedrooms: [1, [Validators.required, Validators.min(0), Validators.max(20)]], bathrooms: [1, [Validators.required, Validators.min(0), Validators.max(20)]], publish: [false], status: [PropertyStatus.Draft]
  });

  constructor() {
    if (this.propertyId) {
      this.service.getMine(1, 100).subscribe({ next: (result) => { const item = result.items.find((x) => x.id === this.propertyId); if (!item) { this.error.set('Property was not found in your account.'); return; } this.current = item; this.form.patchValue(item); }, error: (error: unknown) => this.error.set(this.errors.getMessage(error)) });
    }
  }

  submit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); this.error.set('Complete all required property fields.'); return; }
    this.saving.set(true); this.error.set('');
    const value = this.form.getRawValue();
    const request$ = this.isEdit && this.propertyId && this.current
      ? this.service.update(this.propertyId, { title: value.title, addressLine1: value.addressLine1, locality: value.locality, city: value.city, state: value.state, postalCode: value.postalCode, monthlyRent: value.monthlyRent, securityDeposit: value.securityDeposit, bedrooms: value.bedrooms, bathrooms: value.bathrooms, status: value.status, rowVersion: this.current.rowVersion })
      : this.service.create({ title: value.title, addressLine1: value.addressLine1, locality: value.locality, city: value.city, state: value.state, postalCode: value.postalCode, monthlyRent: value.monthlyRent, securityDeposit: value.securityDeposit, bedrooms: value.bedrooms, bathrooms: value.bathrooms, publish: value.publish });
    request$.pipe(finalize(() => this.saving.set(false))).subscribe({ next: () => void this.router.navigate(['/owner/properties']), error: (error: unknown) => this.error.set(this.errors.getMessage(error)) });
  }
}
