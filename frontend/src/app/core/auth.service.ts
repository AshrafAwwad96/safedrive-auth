import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { AuthResponse, MessageResponse, RegisterRequest, ResetPasswordRequest, User } from './models';

const STORAGE_KEY = 'safedrive-auth.session';

interface Session {
  token: string;
  expiresAt: string;
  user: User;
}

/** Why the user is back on the Login page; the page shows the matching message. */
export type LoginNotice = 'registered' | 'reset' | 'logged-out' | 'expired';

/**
 * Keeps the JWT in localStorage so a page refresh does not sign the user out, and talks to /api/auth.
 * The token itself is checked by the API on every request; here it is only kept and sent.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly session = signal<Session | null>(this.restore());

  readonly user = computed(() => this.session()?.user ?? null);
  readonly isLoggedIn = computed(() => this.session() !== null);

  token(): string | null {
    const session = this.session();
    if (session && new Date(session.expiresAt).getTime() <= Date.now()) {
      this.clear();
      return null;
    }
    return session?.token ?? null;
  }

  register(request: RegisterRequest): Observable<MessageResponse> {
    return this.http.post<MessageResponse>('/api/auth/register', request);
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>('/api/auth/login', { email, password })
      .pipe(tap((response) => this.save(response)));
  }

  /** Refreshes the user from the API (after a page refresh); a 401 is handled by the interceptor. */
  refreshUser(): Observable<User> {
    return this.http.get<User>('/api/auth/me').pipe(
      tap((user) => {
        const session = this.session();
        if (session) this.save({ ...session, user });
      }),
    );
  }

  forgotPassword(email: string): Observable<MessageResponse> {
    return this.http.post<MessageResponse>('/api/auth/forgot-password', { email });
  }

  validateResetToken(token: string): Observable<void> {
    return this.http.get<void>('/api/auth/reset-password/validate', { params: { token } });
  }

  resetPassword(request: ResetPasswordRequest): Observable<MessageResponse> {
    return this.http.post<MessageResponse>('/api/auth/reset-password', request);
  }

  /**
   * Ends the session on the server (the token stops working there too), removes it here and goes to Login.
   * The local sign-out happens even if the API cannot be reached.
   */
  logout(): void {
    const token = this.token();
    const done = () => {
      this.clear();
      void this.router.navigate(['/login'], { queryParams: { notice: 'logged-out' satisfies LoginNotice } });
    };
    if (!token) {
      done();
      return;
    }
    this.http.post<void>('/api/auth/logout', null).subscribe({ next: done, error: done });
  }

  /** Called by the interceptor when the API says the token is no longer valid. */
  expire(returnUrl: string): void {
    if (!this.session()) return;
    this.clear();
    void this.router.navigate(['/login'], {
      queryParams: { notice: 'expired' satisfies LoginNotice, returnUrl },
    });
  }

  private save(response: Session): void {
    const session: Session = { token: response.token, expiresAt: response.expiresAt, user: response.user };
    this.session.set(session);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      /* private mode: the session still lasts until the tab closes */
    }
  }

  private clear(): void {
    this.session.set(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* nothing to remove */
    }
  }

  private restore(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const session = JSON.parse(raw) as Session;
      if (!session.token || new Date(session.expiresAt).getTime() <= Date.now()) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return session;
    } catch {
      return null;
    }
  }
}
