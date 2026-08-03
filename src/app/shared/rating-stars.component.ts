import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'app-rating-stars',
  standalone: true,
  template: `
    <span class="rating-stars" [class.compact]="compact" [attr.aria-label]="label">
      <span class="rating-stars-base" aria-hidden="true">★★★★★</span>
      <span class="rating-stars-fill" aria-hidden="true" [style.width.%]="percentage">★★★★★</span>
    </span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RatingStarsComponent {
  @Input() rating: number | null = null;
  @Input() compact = false;

  get percentage(): number {
    const normalized = Math.min(5, Math.max(0, Number(this.rating ?? 0)));
    return normalized * 20;
  }

  get label(): string {
    return this.rating == null ? 'No rating yet' : `${this.rating.toFixed(1)} out of 5 stars`;
  }
}
