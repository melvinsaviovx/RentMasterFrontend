import { ChangeDetectionStrategy, Component, DestroyRef, Input, OnChanges, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { PropertyService } from '../core/services/property.service';

@Component({
  selector: 'app-property-photo',
  standalone: true,
  template: `
    @if (url()) {
      <img [src]="url()" [alt]="alt">
    } @else if (loading()) {
      <span class="photo-fallback">Loading photo…</span>
    } @else {
      <span class="photo-fallback">Photo unavailable</span>
    }
  `,
  styles: [`
    :host{display:block;width:100%;height:100%;background:#e8eef9;overflow:hidden}
    img{display:block;width:100%;height:100%;object-fit:cover}
    .photo-fallback{display:grid;place-items:center;width:100%;height:100%;padding:10px;color:#6b7890;font-size:11px;font-weight:750;text-align:center}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PropertyPhotoComponent implements OnChanges {
  @Input({ required: true }) propertyId = '';
  @Input({ required: true }) photoId = '';
  @Input() alt = 'Property photo';

  private readonly service = inject(PropertyService);
  private readonly destroyRef = inject(DestroyRef);
  private request: Subscription | null = null;
  private activeUrl: string | null = null;

  readonly url = signal<string | null>(null);
  readonly loading = signal(false);

  constructor() {
    this.destroyRef.onDestroy(() => this.cleanup());
  }

  ngOnChanges(): void {
    this.load();
  }

  private load(): void {
    this.cancelRequest();
    this.releaseUrl();

    if (!this.propertyId || !this.photoId) {
      this.loading.set(false);
      return;
    }

    const requestedPropertyId = this.propertyId;
    const requestedPhotoId = this.photoId;
    this.loading.set(true);
    this.request = this.service.getPhoto(requestedPropertyId, requestedPhotoId).subscribe({
      next: (blob) => {
        if (requestedPropertyId !== this.propertyId || requestedPhotoId !== this.photoId) return;
        this.releaseUrl();
        this.activeUrl = URL.createObjectURL(blob);
        this.url.set(this.activeUrl);
        this.loading.set(false);
      },
      error: () => {
        if (requestedPropertyId !== this.propertyId || requestedPhotoId !== this.photoId) return;
        this.url.set(null);
        this.loading.set(false);
      }
    });
  }

  private cleanup(): void {
    this.cancelRequest();
    this.releaseUrl();
  }

  private cancelRequest(): void {
    this.request?.unsubscribe();
    this.request = null;
  }

  private releaseUrl(): void {
    if (this.activeUrl) URL.revokeObjectURL(this.activeUrl);
    this.activeUrl = null;
    this.url.set(null);
  }
}
