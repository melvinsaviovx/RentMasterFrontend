import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { AppRole } from '../models/api.models';
import { AppIconComponent } from '../shared/app-icon.component';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  roles?: AppRole[];
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, AppIconComponent],
  template: `
    <div class="workspace-shell">
      <header class="workspace-header">
        <div class="workspace-header-inner">
          <a class="workspace-brand" routerLink="/dashboard" aria-label="Rent Master dashboard">
            <span class="workspace-brand-mark"><img src="/assets/brand/rent-master-icon.png" alt=""></span>
            <span><strong>Rent Master</strong><small>Rental workspace</small></span>
          </a>

          <div class="workspace-context">
            <span>{{ roleWelcome() }}</span>
            <strong>{{ workspaceMessage() }}</strong>
          </div>

          <div class="workspace-account">
            @if (showProfileCode()) {
              <a class="workspace-profile-code" routerLink="/reputation">
                <span>Profile</span><strong>{{ auth.profileCode() }}</strong>
              </a>
            }
            <div class="workspace-user">
              <span class="avatar">{{ initials() }}</span>
              <span class="workspace-user-copy"><strong>{{ auth.email() }}</strong><small>{{ auth.roles().join(' · ') }}</small></span>
            </div>
            <button type="button" class="workspace-signout" (click)="auth.logout()">Sign out</button>
            <button type="button" class="menu-button workspace-menu-button" (click)="menuOpen.set(!menuOpen())" aria-label="Toggle navigation">
              <app-icon [name]="menuOpen() ? 'close' : 'menu'" />
            </button>
          </div>
        </div>
      </header>

      <nav class="workspace-nav" [class.open]="menuOpen()" aria-label="Main navigation">
        <div class="workspace-nav-inner">
          @for (item of visibleItems(); track item.route) {
            <a [routerLink]="item.route" routerLinkActive="active" (click)="closeMenu()">
              <app-icon [name]="item.icon" />
              <span>{{ item.label }}</span>
            </a>
          }
        </div>
      </nav>

      <main class="workspace-main">
        <section class="content-area">
          <router-outlet />
        </section>
      </main>

      <footer class="app-footer workspace-footer">
        <span>© 2026 AvioInfotech</span>
        <span>Rent Master · Manage rentals with clarity</span>
      </footer>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ShellComponent {
  readonly auth = inject(AuthService);
  readonly menuOpen = signal(false);

  private readonly navItems: NavItem[] = [
    { label: 'Overview', route: '/dashboard', icon: 'dashboard' },
    { label: 'Find a home', route: '/properties/search', icon: 'search', roles: ['Tenant'] },
    { label: 'Properties', route: '/owner/properties', icon: 'property', roles: ['Owner'] },
    { label: 'Applications', route: '/applications', icon: 'application', roles: ['Tenant'] },
    { label: 'Tenancies', route: '/tenancies', icon: 'tenancy', roles: ['Owner', 'Tenant'] },
    { label: 'Messages', route: '/messages', icon: 'messages', roles: ['Owner', 'Tenant'] },
    { label: 'Maintenance', route: '/maintenance', icon: 'property', roles: ['Owner', 'Tenant', 'Maintenance', 'Admin'] },
    { label: 'Verification', route: '/verification', icon: 'verification', roles: ['Owner', 'Tenant'] },
    { label: 'Reputation', route: '/reputation', icon: 'reputation', roles: ['Owner', 'Tenant'] },
    { label: 'Identity reviews', route: '/admin/verification', icon: 'moderation', roles: ['Admin', 'Moderator'] },
    { label: 'Reported reviews', route: '/admin/reviews', icon: 'review', roles: ['Admin', 'Moderator'] },
    { label: 'Support requests', route: '/admin/support', icon: 'help', roles: ['Admin', 'Moderator'] },
    { label: 'Help', route: '/help', icon: 'help' }
  ];

  readonly visibleItems = computed(() => {
    const roles = this.auth.roles();
    return this.navItems.filter((item) => !item.roles || item.roles.some((role) => roles.includes(role)));
  });

  readonly initials = computed(() => {
    const localPart = this.auth.email().split('@')[0] || 'RM';
    return localPart.slice(0, 2).toUpperCase();
  });

  readonly showProfileCode = computed(() => this.auth.hasAnyRole(['Owner', 'Tenant']));

  readonly roleWelcome = computed(() => {
    const role = this.auth.primaryRole();
    if (role === 'Owner') return 'Owner workspace';
    if (role === 'Tenant') return 'Tenant workspace';
    if (role === 'Maintenance') return 'Maintenance workspace';
    if (role === 'Admin' || role === 'Moderator') return 'Administration';
    return 'Rent Master';
  });

  readonly workspaceMessage = computed(() => {
    const role = this.auth.primaryRole();
    if (role === 'Owner') return 'Properties, tenancies and tenant activity';
    if (role === 'Tenant') return 'Homes, applications and tenancy activity';
    if (role === 'Maintenance') return 'Assigned property maintenance jobs';
    return 'Review and platform operations';
  });

  closeMenu(): void {
    this.menuOpen.set(false);
  }
}
