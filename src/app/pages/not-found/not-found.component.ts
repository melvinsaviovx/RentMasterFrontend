import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `<main class="standalone-state"><span>404</span><h1>Page not found</h1><p>The requested Rent Master page does not exist or is no longer available.</p><a class="button primary" routerLink="/dashboard">Return to dashboard</a></main>`,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class NotFoundComponent {}
