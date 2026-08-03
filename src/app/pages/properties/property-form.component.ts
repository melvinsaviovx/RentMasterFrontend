import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PropertyService } from '../../core/services/property.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { OwnerPropertyDto, PropertyPhotoDto, PropertyStatus } from '../../models/api.models';
import { PropertyPhotoComponent } from '../../shared/property-photo.component';

interface SelectedPhoto { file: File; previewUrl: string; }

@Component({
  selector: 'app-property-form', standalone: true, imports: [ReactiveFormsModule, RouterLink, PropertyPhotoComponent],
  template: `
    <a class="back-link" routerLink="/owner/properties">← Back to properties</a>
    <header class="page-header"><div><span class="eyebrow">{{ isEdit ? 'Update listing' : 'New property' }}</span><h1>{{ isEdit ? 'Edit property' : 'Add a property' }}</h1><p>Add accurate details and clear photos so tenants can understand the home before applying.</p></div></header>
    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (loading()) { <div class="loading-state"><span class="spinner"></span><p>Loading property…</p></div> }
    @else { <form class="panel form-panel" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <div class="form-section"><div class="section-number">1</div><div class="section-content"><h2>Property basics</h2><p class="form-section-copy">Use a meaningful title and the correct room details.</p><div class="form-grid two">
        <label class="field span-two"><span>Listing title</span><input maxlength="160" formControlName="title" placeholder="Well-maintained 2 BHK near OMR">@if(invalid('title')){<small class="field-error">Enter a clear title using 160 characters or fewer.</small>}</label>
        <label class="field"><span>Bedrooms</span><input type="number" min="1" max="20" formControlName="bedrooms">@if(invalid('bedrooms')){<small class="field-error">Enter between 1 and 20.</small>}</label>
        <label class="field"><span>Bathrooms</span><input type="number" min="1" max="20" formControlName="bathrooms">@if(invalid('bathrooms')){<small class="field-error">Enter between 1 and 20.</small>}</label>
      </div></div></div>

      <div class="form-section"><div class="section-number">2</div><div class="section-content"><h2>Address</h2><p class="form-section-copy">Tenants see the locality, city, state and PIN code. The full street address remains private until needed.</p><div class="form-grid two">
        <label class="field span-two"><span>Door number and street</span><input maxlength="250" formControlName="addressLine1" placeholder="Door number, building and street">@if(invalid('addressLine1')){<small class="field-error">Enter the street address.</small>}</label>
        <label class="field"><span>Locality</span><input maxlength="120" formControlName="locality" placeholder="Thoraipakkam"></label><label class="field"><span>City</span><input maxlength="120" formControlName="city" placeholder="Chennai"></label>
        <label class="field"><span>State</span><input maxlength="120" formControlName="state" placeholder="Tamil Nadu"></label><label class="field"><span>PIN code</span><input maxlength="6" inputmode="numeric" formControlName="postalCode" placeholder="600097">@if(invalid('postalCode')){<small class="field-error">Enter a valid 6-digit PIN code.</small>}</label>
      </div></div></div>

      <div class="form-section"><div class="section-number">3</div><div class="section-content"><h2>Rent</h2><p class="form-section-copy">Use realistic amounts in Indian rupees.</p><div class="form-grid two">
        <label class="field"><span>Monthly rent</span><input type="number" min="500" step="1" formControlName="monthlyRent" placeholder="22000">@if(invalid('monthlyRent')){<small class="field-error">Monthly rent must be at least ₹500.</small>}</label>
        <label class="field"><span>Security deposit</span><input type="number" min="0" step="1" formControlName="securityDeposit" placeholder="66000"></label>
        @if(isEdit){<label class="field span-two"><span>Listing status</span><select formControlName="status"><option [ngValue]="PropertyStatus.Draft">Draft — visible only to you</option><option [ngValue]="PropertyStatus.Published">Published — visible to tenants</option><option [ngValue]="PropertyStatus.Reserved" disabled>Reserved — managed by tenancy</option><option [ngValue]="PropertyStatus.Occupied" disabled>Occupied — managed by tenancy</option><option [ngValue]="PropertyStatus.Inactive">Inactive — hidden from search</option></select></label>}
        @else{<label class="check-field span-two"><input type="checkbox" formControlName="publish"><span><strong>Publish after saving</strong><small>Leave unchecked to keep this as a private draft.</small></span></label>}
      </div></div></div>

      <div class="form-section"><div class="section-number">4</div><div class="section-content"><h2>Property photos</h2><p class="form-section-copy">Attach 1 to 10 clear photos. The first photo is used as the main listing image.</p>
        <div class="photo-picker"><input type="file" accept="image/jpeg,image/png,image/webp" multiple (change)="choosePhotos($event)"><small class="form-hint">JPG, PNG or WEBP. Maximum 8 MB per photo.</small></div>
        @if(photoError()){<small class="field-error">{{ photoError() }}</small>}
        @if(existingPhotos().length || selectedPhotos().length){<div class="photo-preview-grid">
          @for(photo of existingPhotos();track photo.id){<div class="photo-preview"><app-property-photo [propertyId]="workingPropertyId()!" [photoId]="photo.id" [alt]="photo.originalFileName" /><button type="button" aria-label="Remove photo" (click)="removeExistingPhoto(photo)">×</button></div>}
          @for(photo of selectedPhotos();track photo.previewUrl){<div class="photo-preview"><img [src]="photo.previewUrl" alt="Selected property photo"><button type="button" aria-label="Remove selected photo" (click)="removeSelectedPhoto(photo)">×</button></div>}
        </div>}
      </div></div>

      <div class="form-actions"><a class="button ghost" routerLink="/owner/properties">Cancel</a><button class="button primary" type="submit" [disabled]="saving() || form.invalid">{{ saving() ? 'Saving property…' : (isEdit ? 'Save changes' : 'Create property') }}</button></div>
    </form>}
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PropertyFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(PropertyService);
  private readonly errors = inject(ErrorMessageService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly PropertyStatus = PropertyStatus;
  readonly propertyId = this.route.snapshot.paramMap.get('id');
  readonly isEdit = !!this.propertyId;
  readonly loading = signal(this.isEdit);
  readonly saving = signal(false);
  readonly error = signal('');
  readonly photoError = signal('');
  readonly existingPhotos = signal<PropertyPhotoDto[]>([]);
  readonly selectedPhotos = signal<SelectedPhoto[]>([]);

  private current: OwnerPropertyDto | null = null;
  readonly workingPropertyId = signal<string | null>(this.propertyId);

  readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(160)]],
    addressLine1: ['', [Validators.required, Validators.maxLength(250)]],
    locality: ['', [Validators.required, Validators.maxLength(120)]],
    city: ['', [Validators.required, Validators.maxLength(120)]],
    state: ['', [Validators.required, Validators.maxLength(120)]],
    postalCode: ['', [Validators.required, Validators.pattern(/^[1-9][0-9]{5}$/)]],
    monthlyRent: [0, [Validators.required, Validators.min(500)]],
    securityDeposit: [0, [Validators.required, Validators.min(0)]],
    bedrooms: [1, [Validators.required, Validators.min(1), Validators.max(20)]],
    bathrooms: [1, [Validators.required, Validators.min(1), Validators.max(20)]],
    publish: [false],
    status: [PropertyStatus.Draft]
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.releaseSelectedPhotoUrls());
    if (this.propertyId) this.loadForEdit();
  }

  invalid(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.dirty || control.touched);
  }

  choosePhotos(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    this.photoError.set('');

    const total = this.existingPhotos().length + this.selectedPhotos().length + files.length;
    if (total > 10) {
      this.photoError.set('You can add up to 10 photos.');
      input.value = '';
      return;
    }

    const accepted: SelectedPhoto[] = [];
    const rejected: string[] = [];
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        rejected.push(`${file.name}: choose JPG, PNG or WEBP.`);
        continue;
      }
      if (file.size > 8 * 1024 * 1024) {
        rejected.push(`${file.name}: maximum size is 8 MB.`);
        continue;
      }
      accepted.push({ file, previewUrl: URL.createObjectURL(file) });
    }

    this.selectedPhotos.update((items) => [...items, ...accepted]);
    if (rejected.length) this.photoError.set(rejected.join(' '));
    input.value = '';
  }

  removeSelectedPhoto(photo: SelectedPhoto): void {
    URL.revokeObjectURL(photo.previewUrl);
    this.selectedPhotos.update((items) => items.filter((item) => item !== photo));
  }

  async removeExistingPhoto(photo: PropertyPhotoDto): Promise<void> {
    const id = this.workingPropertyId();
    if (!id || this.saving()) return;

    this.saving.set(true);
    this.error.set('');
    try {
      await firstValueFrom(this.service.deletePhoto(id, photo.id));
      this.existingPhotos.update((items) => items.filter((item) => item.id !== photo.id));
    } catch (error) {
      this.error.set(this.errors.getMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  async submit(): Promise<void> {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    if (this.existingPhotos().length + this.selectedPhotos().length === 0) {
      this.photoError.set('Attach at least one property photo.');
      return;
    }

    this.saving.set(true);
    this.error.set('');
    this.photoError.set('');

    try {
      const value = this.form.getRawValue();
      const targetStatus = this.isEdit ? value.status : (value.publish ? PropertyStatus.Published : PropertyStatus.Draft);
      let saved: OwnerPropertyDto;

      if (this.workingPropertyId() && this.current) {
        const mustUploadBeforePublishing = targetStatus === PropertyStatus.Published && this.existingPhotos().length === 0;
        saved = await firstValueFrom(this.service.update(this.workingPropertyId()!, {
          title: value.title,
          addressLine1: value.addressLine1,
          locality: value.locality,
          city: value.city,
          state: value.state,
          postalCode: value.postalCode,
          monthlyRent: value.monthlyRent,
          securityDeposit: value.securityDeposit,
          bedrooms: value.bedrooms,
          bathrooms: value.bathrooms,
          status: mustUploadBeforePublishing ? PropertyStatus.Draft : targetStatus,
          rowVersion: this.current.rowVersion
        }));
      } else {
        saved = await firstValueFrom(this.service.create({
          title: value.title,
          addressLine1: value.addressLine1,
          locality: value.locality,
          city: value.city,
          state: value.state,
          postalCode: value.postalCode,
          monthlyRent: value.monthlyRent,
          securityDeposit: value.securityDeposit,
          bedrooms: value.bedrooms,
          bathrooms: value.bathrooms,
          publish: false
        }));
        this.workingPropertyId.set(saved.id);
      }

      this.current = saved;
      await this.uploadSelectedPhotos(saved.id);

      if (targetStatus === PropertyStatus.Published && saved.status !== PropertyStatus.Published) {
        saved = await firstValueFrom(this.service.update(saved.id, {
          title: value.title,
          addressLine1: value.addressLine1,
          locality: value.locality,
          city: value.city,
          state: value.state,
          postalCode: value.postalCode,
          monthlyRent: value.monthlyRent,
          securityDeposit: value.securityDeposit,
          bedrooms: value.bedrooms,
          bathrooms: value.bathrooms,
          status: PropertyStatus.Published,
          rowVersion: saved.rowVersion
        }));
        this.current = saved;
      }

      this.releaseSelectedPhotoUrls();
      this.selectedPhotos.set([]);
      await this.router.navigate(['/owner/properties']);
    } catch (error) {
      this.error.set(this.errors.getMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  private async uploadSelectedPhotos(propertyId: string): Promise<void> {
    for (const photo of [...this.selectedPhotos()]) {
      const uploaded = await firstValueFrom(this.service.uploadPhoto(propertyId, photo.file));
      this.existingPhotos.update((items) => [...items, uploaded]);
      this.removeSelectedPhoto(photo);
    }
  }

  private async loadForEdit(): Promise<void> {
    try {
      const result = await firstValueFrom(this.service.getMine(1, 100));
      this.current = result.items.find((item) => item.id === this.propertyId) ?? null;
      if (!this.current) {
        this.error.set('Property was not found.');
        return;
      }

      this.form.patchValue({ ...this.current, publish: false });
      const details = await firstValueFrom(this.service.getDetails(this.propertyId!));
      this.existingPhotos.set(details.photos);
    } catch (error) {
      this.error.set(this.errors.getMessage(error));
    } finally {
      this.loading.set(false);
    }
  }

  private releaseSelectedPhotoUrls(): void {
    for (const photo of this.selectedPhotos()) URL.revokeObjectURL(photo.previewUrl);
  }
}
