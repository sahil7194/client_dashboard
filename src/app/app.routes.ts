import type { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/auth/auth.guard';
import { Shell } from './layout/shell';

export const routes: Routes = [
  { path: 'login', canActivate: [guestGuard], title: 'Sign in · BGV Client', loadComponent: () => import('./features/login/login').then(m => m.LoginPage) },
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      { path: 'dashboard', title: 'Dashboard · BGV Client', loadComponent: () => import('./features/dashboard/dashboard').then(m => m.DashboardPage) },
      { path: 'lots', title: 'Lots · BGV Client', loadComponent: () => import('./features/lots/lots').then(m => m.LotsPage) },
      { path: 'lots/:id', title: 'Lot · BGV Client', loadComponent: () => import('./features/lot/lot').then(m => m.LotPage) },
      { path: 'employees', title: 'Employees · BGV Client', loadComponent: () => import('./features/employees/employees').then(m => m.EmployeesPage) },
      { path: 'employees/:id', title: 'Employee · BGV Client', loadComponent: () => import('./features/employee/employee').then(m => m.EmployeePage) },
      { path: 'verifications', title: 'Verifications · BGV Client', loadComponent: () => import('./features/verifications/verifications').then(m => m.VerificationsPage) },
      { path: 'invites', title: 'Invites · BGV Client', loadComponent: () => import('./features/invites/invites').then(m => m.InvitesPage) },
      { path: 'reports', title: 'Reports · BGV Client', loadComponent: () => import('./features/reports/reports').then(m => m.ReportsPage) },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
