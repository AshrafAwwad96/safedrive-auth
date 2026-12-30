import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'my-trips' },
  {
    path: 'login',
    canActivate: [guestGuard],
    title: 'Log in · SafeDrive',
    loadComponent: () => import('./pages/login/login').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    title: 'Create account · SafeDrive',
    loadComponent: () => import('./pages/register/register').then((m) => m.RegisterPage),
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    title: 'Forgot password · SafeDrive',
    loadComponent: () => import('./pages/forgot-password/forgot-password').then((m) => m.ForgotPasswordPage),
  },
  {
    path: 'reset-password',
    title: 'Set a new password · SafeDrive',
    loadComponent: () => import('./pages/reset-password/reset-password').then((m) => m.ResetPasswordPage),
  },
  {
    path: 'my-trips',
    canActivate: [authGuard],
    title: 'My trips · SafeDrive',
    loadComponent: () => import('./pages/my-trips/my-trips').then((m) => m.MyTripsPage),
  },
  { path: '**', redirectTo: 'my-trips' },
];
