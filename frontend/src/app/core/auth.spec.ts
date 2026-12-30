import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { authGuard, guestGuard } from './auth.guards';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

const user = { id: 1, fullName: 'Ali Hassan', email: 'ali@mail.com', phoneNumber: null };
const inOneHour = () => new Date(Date.now() + 3_600_000).toISOString();

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  return {
    auth: TestBed.inject(AuthService),
    http: TestBed.inject(HttpTestingController),
    router: TestBed.inject(Router),
  };
}

function signIn(auth: AuthService, http: HttpTestingController) {
  auth.login('ali@mail.com', 'Secret123').subscribe();
  http.expectOne('/api/auth/login').flush({ token: 'jwt-1', expiresAt: inOneHour(), user });
}

describe('AuthService', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the session in localStorage, so a page refresh stays signed in', () => {
    const first = setup();
    signIn(first.auth, first.http);
    expect(first.auth.user()?.fullName).toBe('Ali Hassan');

    TestBed.resetTestingModule();
    const afterRefresh = setup();
    expect(afterRefresh.auth.isLoggedIn()).toBe(true);
    expect(afterRefresh.auth.token()).toBe('jwt-1');
  });

  it('drops a stored session that has already expired', () => {
    localStorage.setItem(
      'safedrive-auth.session',
      JSON.stringify({ token: 'old', expiresAt: new Date(Date.now() - 1000).toISOString(), user }),
    );
    const { auth } = setup();
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('safedrive-auth.session')).toBeNull();
  });

  it('sends the token with API calls', () => {
    const { auth, http } = setup();
    signIn(auth, http);

    TestBed.inject(HttpClient).get('/api/trips/mine').subscribe();
    expect(http.expectOne('/api/trips/mine').request.headers.get('Authorization')).toBe('Bearer jwt-1');
  });

  it('signs out when a protected call answers 401', () => {
    const { auth, http, router } = setup();
    signIn(auth, http);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    TestBed.inject(HttpClient)
      .get('/api/trips/mine')
      .subscribe({ error: () => undefined });
    http.expectOne('/api/trips/mine').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isLoggedIn()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(
      ['/login'],
      expect.objectContaining({ queryParams: expect.objectContaining({ notice: 'expired' }) }),
    );
  });

  it('does not treat a wrong password (401 from login) as an ended session', () => {
    const { auth, http, router } = setup();
    const navigate = vi.spyOn(router, 'navigate');

    auth.login('ali@mail.com', 'wrong').subscribe({ error: () => undefined });
    http
      .expectOne('/api/auth/login')
      .flush({ detail: 'Invalid email or password.' }, { status: 401, statusText: 'Unauthorized' });

    expect(navigate).not.toHaveBeenCalled();
  });

  it('logs out on the server, clears the session and goes to Login', () => {
    const { auth, http, router } = setup();
    signIn(auth, http);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    auth.logout();
    const request = http.expectOne('/api/auth/logout');
    expect(request.request.headers.get('Authorization')).toBe('Bearer jwt-1');
    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('safedrive-auth.session')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { notice: 'logged-out' } });
  });
});

describe('guards', () => {
  beforeEach(() => localStorage.clear());

  const run = (guard: typeof authGuard, url = '/my-trips') =>
    TestBed.runInInjectionContext(() => guard({} as never, { url } as never));

  it('sends a visitor from a protected page to Login, remembering where they were going', () => {
    setup();
    const result = run(authGuard) as UrlTree;
    expect(result.toString()).toBe('/login?returnUrl=%2Fmy-trips');
  });

  it('lets a signed-in user in, and keeps them away from Login and Register', () => {
    const { auth, http } = setup();
    signIn(auth, http);
    expect(run(authGuard)).toBe(true);
    expect((run(guestGuard) as UrlTree).toString()).toBe('/my-trips');
  });
});
