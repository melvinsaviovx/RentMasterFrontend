import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'app-icon',
  standalone: true,
  template: `
    <svg
      class="app-icon-svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false">
      @switch (name) {
        @case ('dashboard') {
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        }
        @case ('search') {
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4.5 4.5" />
        }
        @case ('property') {
          <path d="m3.5 10 8.5-7 8.5 7" />
          <path d="M5.5 9v11h13V9" />
          <path d="M9.5 20v-6h5v6" />
        }
        @case ('application') {
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <path d="M9 8h6M9 12h6M9 16h4" />
        }
        @case ('tenancy') {
          <path d="M4 10.5 12 4l8 6.5" />
          <path d="M6 9.5V20h12V9.5" />
          <path d="M9 14h6" />
        }
        @case ('messages') {
          <path d="M4 5.5h16v11H9l-5 3v-14Z" />
          <path d="M8 10h8M8 13h5" />
        }
        @case ('verification') {
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <circle cx="9" cy="9" r="2" />
          <path d="M7 15h4M14 8h3M14 12h3M14 16h3" />
        }
        @case ('user') {
          <circle cx="12" cy="8" r="4" />
          <path d="M4.5 21c.8-4.2 3.3-6.3 7.5-6.3s6.7 2.1 7.5 6.3" />
        }
        @case ('reputation') {
          <path d="m12 3 2.6 5.3 5.9.9-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.9L12 3Z" />
        }
        @case ('moderation') {
          <path d="M12 3 5 6v5c0 4.8 2.9 8 7 10 4.1-2 7-5.2 7-10V6l-7-3Z" />
          <path d="m9 12 2 2 4-4" />
        }
        @case ('review') {
          <path d="M4 4h16v13H8l-4 3V4Z" />
          <path d="m12 7 .9 1.9 2.1.3-1.5 1.5.4 2.1-1.9-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3L12 7Z" />
        }
        @case ('menu') {
          <path d="M4 7h16M4 12h16M4 17h16" />
        }
        @case ('refresh') {
          <path d="M20 6v5h-5" />
          <path d="M18.2 15.5A7.5 7.5 0 1 1 19.6 9" />
        }
        @case ('arrow-left') {
          <path d="m15 18-6-6 6-6" />
        }
        @case ('arrow-right') {
          <path d="m9 6 6 6-6 6" />
        }
        @case ('arrow-down') {
          <path d="m6 9 6 6 6-6" />
        }
        @case ('send') {
          <path d="m21 3-8.5 18-2.2-7.3L3 11.5 21 3Z" />
          <path d="m10.3 13.7 4.3-4.3" />
        }
        @case ('mail') {
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m4 7 8 6 8-6" />
        }
        @case ('help') {
          <circle cx="12" cy="12" r="9" />
          <path d="M9.8 9a2.4 2.4 0 1 1 3.5 2.1c-.9.5-1.3 1-1.3 2" />
          <path d="M12 17h.01" />
        }
        @case ('close') {
          <path d="m6 6 12 12M18 6 6 18" />
        }
        @default {
          <circle cx="12" cy="12" r="8" />
        }
      }
    </svg>
  `,
  styles: [`
    :host { display: inline-grid; place-items: center; width: 1em; height: 1em; }
    .app-icon-svg { display: block; width: 100%; height: 100%; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppIconComponent {
  @Input() name = '';
}
