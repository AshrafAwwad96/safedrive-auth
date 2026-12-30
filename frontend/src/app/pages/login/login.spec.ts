import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { LoginPage } from './login';

function render(notice?: string) {
  TestBed.configureTestingModule({
    imports: [LoginPage],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(LoginPage);
  if (notice) fixture.componentRef.setInput('notice', notice);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, http: TestBed.inject(HttpTestingController) };
}

function type(el: HTMLElement, selector: string, value: string) {
  const input = el.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

describe('LoginPage', () => {
  beforeEach(() => localStorage.clear());

  it('has visible labels and hides the password by default', () => {
    const { el } = render();
    expect(el.querySelector('label[for=email]')?.textContent).toContain('Email');
    expect(el.querySelector('label[for=password]')?.textContent).toContain('Password');
    expect(el.querySelector<HTMLInputElement>('#password')!.type).toBe('password');
    expect(el.textContent).toContain('Forgot password?');
    expect(el.textContent).toContain("Don't have an account?");
  });

  it('shows the success message after registering', () => {
    const { el } = render('registered');
    expect(el.textContent).toContain('Your account was created. Log in to continue.');
  });

  it('shows errors next to the fields and sends nothing when the form is empty', async () => {
    const { fixture, el, http } = render();
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await fixture.whenStable();

    expect(el.querySelector('#email-error')?.textContent).toContain('Email is required.');
    expect(el.querySelector('#password-error')?.textContent).toContain('Password is required.');
    http.expectNone('/api/auth/login');
  });

  it('disables the button while signing in and shows the one message for wrong credentials', async () => {
    const { fixture, el, http } = render();
    type(el, '#email', 'ali@mail.com');
    type(el, '#password', 'wrong-pass');
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await fixture.whenStable();

    const button = el.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('Logging in');

    http
      .expectOne('/api/auth/login')
      .flush({ detail: 'Invalid email or password.' }, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    expect(el.querySelector('[role=alert]')?.textContent).toContain('Invalid email or password.');
    expect(button.disabled).toBe(false);
  });

  it('goes to My Trips after a successful login', async () => {
    const { fixture, el, http } = render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    type(el, '#email', 'ali@mail.com');
    type(el, '#password', 'Secret123');
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await fixture.whenStable();

    http.expectOne('/api/auth/login').flush({
      token: 'jwt',
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      user: { id: 1, fullName: 'Ali Hassan', email: 'ali@mail.com', phoneNumber: null },
    });
    expect(navigate).toHaveBeenCalledWith('/my-trips');
  });
});
