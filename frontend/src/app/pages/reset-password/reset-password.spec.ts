import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ResetPasswordPage } from './reset-password';

function render(token?: string) {
  TestBed.configureTestingModule({
    imports: [ResetPasswordPage],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(ResetPasswordPage);
  if (token) fixture.componentRef.setInput('token', token);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, http: TestBed.inject(HttpTestingController) };
}

describe('ResetPasswordPage', () => {
  it('says the link cannot be used when there is no token', () => {
    const { el } = render();
    expect(el.textContent).toContain('This reset link is invalid or has expired. Request a new one.');
  });

  it('checks the link first and shows the clear message for an expired or used link', async () => {
    const { fixture, el, http } = render('abc');
    expect(el.textContent).toContain('Checking your reset link');

    http
      .expectOne((r) => r.url === '/api/auth/reset-password/validate' && r.params.get('token') === 'abc')
      .flush(null, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();

    expect(el.textContent).toContain('This reset link is invalid or has expired.');
    expect(el.querySelector('a[href="/forgot-password"]')).not.toBeNull();
  });

  it('shows the new password form for a valid link', async () => {
    const { fixture, el, http } = render('abc');
    http
      .expectOne((r) => r.url === '/api/auth/reset-password/validate')
      .flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();

    expect(el.querySelector<HTMLInputElement>('#password')!.type).toBe('password');
    expect(el.querySelector('#confirmPassword')).not.toBeNull();
  });
});
