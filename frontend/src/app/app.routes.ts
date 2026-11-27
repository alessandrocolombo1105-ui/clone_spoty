import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guards';
import { FAVORITES_ENABLED } from './core/config';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Accedi · Spoty',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login/login').then((m) => m.Login),
  },
  {
    path: 'register',
    title: 'Crea account · Spoty',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register/register').then((m) => m.Register),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./features/shell/shell').then((m) => m.Shell),
    children: [
      {
        path: '',
        title: 'Libreria · Spoty',
        loadComponent: () => import('./features/library/library-page').then((m) => m.LibraryPage),
      },
      ...(FAVORITES_ENABLED
        ? [
            {
              path: 'liked',
              title: 'Preferiti · Spoty',
              loadComponent: () => import('./features/library/liked-page').then((m) => m.LikedPage),
            },
          ]
        : []),
    ],
  },
  { path: '**', redirectTo: '' },
];
