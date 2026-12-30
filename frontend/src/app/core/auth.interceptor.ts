import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/** Endpoints where a 401 is an answer for the form (wrong password), not an ended session. */
const PUBLIC_AUTH = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
];

/** Sends the JWT with every API call; a 401 from a protected endpoint signs the user out. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const token = request.url.startsWith('/api/') ? auth.token() : null;
  const sent = token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;

  return next(sent).pipe(
    catchError((error: unknown) => {
      const isPublic = PUBLIC_AUTH.some((path) => request.url.startsWith(path));
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isPublic &&
        !request.url.endsWith('/logout')
      ) {
        auth.expire(router.url);
      }
      return throwError(() => error);
    }),
  );
};
