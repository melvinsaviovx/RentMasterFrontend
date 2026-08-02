import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { ShellComponent } from './layout/shell.component';

export const routes: Routes = [
  {
    path: 'auth',
    canActivate: [guestGuard],
    children: [
      { path: 'login', loadComponent: () => import('./pages/auth/login.component').then((m) => m.LoginComponent) },
      { path: 'register', loadComponent: () => import('./pages/auth/register.component').then((m) => m.RegisterComponent) },
      { path: '', pathMatch: 'full', redirectTo: 'login' }
    ]
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', loadComponent: () => import('./pages/dashboard/dashboard.component').then((m) => m.DashboardComponent) },
      { path: 'verification', loadComponent: () => import('./pages/verification/verification.component').then((m) => m.VerificationComponent) },
      { path: 'properties/search', loadComponent: () => import('./pages/properties/property-search.component').then((m) => m.PropertySearchComponent) },
      { path: 'properties/:id', loadComponent: () => import('./pages/properties/property-details.component').then((m) => m.PropertyDetailsComponent) },
      {
        path: 'owner/properties',
        canActivate: [roleGuard],
        data: { roles: ['Owner'] },
        loadComponent: () => import('./pages/properties/owner-properties.component').then((m) => m.OwnerPropertiesComponent)
      },
      {
        path: 'owner/properties/new',
        canActivate: [roleGuard],
        data: { roles: ['Owner'] },
        loadComponent: () => import('./pages/properties/property-form.component').then((m) => m.PropertyFormComponent)
      },
      {
        path: 'owner/properties/:id/edit',
        canActivate: [roleGuard],
        data: { roles: ['Owner'] },
        loadComponent: () => import('./pages/properties/property-form.component').then((m) => m.PropertyFormComponent)
      },
      {
        path: 'owner/properties/:id/applications',
        canActivate: [roleGuard],
        data: { roles: ['Owner'] },
        loadComponent: () => import('./pages/applications/property-applications.component').then((m) => m.PropertyApplicationsComponent)
      },
      {
        path: 'applications',
        canActivate: [roleGuard],
        data: { roles: ['Tenant'] },
        loadComponent: () => import('./pages/applications/my-applications.component').then((m) => m.MyApplicationsComponent)
      },
      { path: 'tenancies', canActivate: [roleGuard], data: { roles: ['Owner', 'Tenant'] }, loadComponent: () => import('./pages/tenancies/tenancies.component').then((m) => m.TenanciesComponent) },
      { path: 'messages', canActivate: [roleGuard], data: { roles: ['Owner', 'Tenant'] }, loadComponent: () => import('./pages/chat/chat.component').then((m) => m.ChatComponent) },
      { path: 'reviews/new/:tenancyId', loadComponent: () => import('./pages/reviews/review-form.component').then((m) => m.ReviewFormComponent) },
      { path: 'reputation', loadComponent: () => import('./pages/reputation/reputation.component').then((m) => m.ReputationComponent) },
      {
        path: 'admin/verification',
        canActivate: [roleGuard],
        data: { roles: ['Admin', 'Moderator'] },
        loadComponent: () => import('./pages/admin/admin-verification.component').then((m) => m.AdminVerificationComponent)
      },
      {
        path: 'admin/reviews',
        canActivate: [roleGuard],
        data: { roles: ['Admin', 'Moderator'] },
        loadComponent: () => import('./pages/admin/admin-reviews.component').then((m) => m.AdminReviewsComponent)
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' }
    ]
  },
  { path: '**', loadComponent: () => import('./pages/not-found/not-found.component').then((m) => m.NotFoundComponent) }
];
