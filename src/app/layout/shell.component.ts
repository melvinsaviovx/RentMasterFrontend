import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { AppRole } from '../models/api.models';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  roles?: AppRole[];
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="app-shell">
      <aside class="sidebar" [class.open]="menuOpen()">
        <a class="brand" routerLink="/dashboard" (click)="closeMenu()" aria-label="Rent Master dashboard">
          <span class="brand-logo-wrap"><img class="brand-logo" src="/assets/brand/rent-master-icon.png" alt=""></span>
          <span class="brand-copy"><strong>Rent Master</strong><small>Manage · Secure · Grow</small></span>
        </a>

        <nav class="nav-list" aria-label="Main navigation">
          @for (item of visibleItems(); track item.route) {
            <a [routerLink]="item.route" routerLinkActive="active" (click)="closeMenu()">
              <span class="nav-icon">{{ item.icon }}</span>
              <span>{{ item.label }}</span>
            </a>
          }
        </nav>

        <div class="sidebar-profile">
          <div class="avatar">{{ initials() }}</div>
          <div class="profile-copy">
            <strong>{{ auth.email() }}</strong>
            <span>{{ auth.roles().join(' · ') }}</span>
          </div>
          <button type="button" class="icon-button" title="Log out" aria-label="Log out" (click)="auth.logout()">↪</button>
        </div>
      </aside>

      @if (menuOpen()) {
        <button class="sidebar-backdrop" aria-label="Close navigation" (click)="closeMenu()"></button>
      }

      <main class="main-area">
        <header class="topbar">
          <button type="button" class="menu-button" (click)="menuOpen.set(!menuOpen())" aria-label="Open navigation">☰</button>
          <a class="mobile-brand" routerLink="/dashboard" aria-label="Rent Master dashboard">
            <img src="/assets/brand/rent-master-icon.png" alt=""><strong>Rent Master</strong>
          </a>
          <div class="topbar-role">
            <span class="topbar-kicker">Secure rental workspace</span>
            <strong>{{ roleWelcome() }}</strong>
          </div>
          @if (!auth.hasAnyRole(['Admin', 'Moderator'])) {
            <a class="profile-code" routerLink="/reputation">
              <span>Profile code</span>
              <strong>{{ auth.profileCode() }}</strong>
            </a>
          } @else {
            <span class="moderator-chip">Protected moderation access</span>
          }
        </header>

        <section class="content-area">
          <router-outlet />
        </section>
      </main>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShellComponent {
  readonly auth = inject(AuthService);
  readonly menuOpen = signal(false);

  private readonly navItems: NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: '⌂' },
    { label: 'Find a home', route: '/properties/search', icon: '⌕', roles: ['Tenant'] },
    { label: 'My properties', route: '/owner/properties', icon: '▦', roles: ['Owner'] },
    { label: 'My applications', route: '/applications', icon: '✉', roles: ['Tenant'] },
    { label: 'Tenancies', route: '/tenancies', icon: '⌂', roles: ['Owner', 'Tenant'] },
    { label: 'Messages', route: '/messages', icon: '✉', roles: ['Owner', 'Tenant'] },
    { label: 'Identity verification', route: '/verification', icon: '✓', roles: ['Owner', 'Tenant'] },
    { label: 'Reputation', route: '/reputation', icon: '★', roles: ['Owner', 'Tenant'] },
    { label: 'KYC moderation', route: '/admin/verification', icon: '◈', roles: ['Admin', 'Moderator'] },
    { label: 'Review moderation', route: '/admin/reviews', icon: '⚑', roles: ['Admin', 'Moderator'] }
  ];

  readonly visibleItems = computed(() => {
    const roles = this.auth.roles();
    return this.navItems.filter((item) => !item.roles || item.roles.some((role) => roles.includes(role)));
  });

  readonly initials = computed(() => {
    const localPart = this.auth.email().split('@')[0] || 'RM';
    return localPart.slice(0, 2).toUpperCase();
  });

  readonly roleWelcome = computed(() => {
    const role = this.auth.primaryRole();
    if (role === 'Owner') return 'Owner portal';
    if (role === 'Tenant') return 'Tenant portal';
    if (role === 'Admin' || role === 'Moderator') return 'Moderation portal';
    return 'Rent Master portal';
  });

  closeMenu(): void {
    this.menuOpen.set(false);
  }
}
