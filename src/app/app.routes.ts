import type { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', title: 'Background verification', loadComponent: () => import('./features/home').then(m => m.Home) },
  {
    path: 'invite/:token',
    title: 'Background verification',
    loadComponent: () => import('./features/invite/invite-page').then(m => m.InvitePage),
  },
  { path: '**', redirectTo: '' },
];
