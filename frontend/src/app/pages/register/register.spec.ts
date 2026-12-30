import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RegisterPage } from './register';

function render() {
  TestBed.configureTestingModule({
    imports: [RegisterPage],
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(RegisterPage);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, http: TestBed.inject(HttpTestingController) };
}

function fill(el: HTMLElement, values: Record<string, string>) {
  for (const [id, value] of Object.entries(values)) {
    const input = el.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }
}

const valid = {
  fullName: 'Ali Hassan',
  email: 'ali@mail.com',
  password: 'Secret123',
  confirmPassword: 'Secret123',
};

describe('RegisterPage', () => {
  it('checks the rules on the page before calling the API', async () => {
    const { fixture, el, http } = render();
    fill(el, { fullName: 'Ali', email: 'not-an-email', password: 'short', confirmPassword: 'other' });
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await fixture.whenStable();

    expect(el.querySelector('#email-error')?.textContent).toContain('Enter a valid email address.');
    expect(el.querySelector('#password-error')?.textContent).toContain('at least 8 characters');
    expect(el.querySelector('#confirmPassword-error')?.textContent).toContain('Passwords do not match.');
    http.expectNone('/api/auth/register');
  });

  it('shows a duplicate email next to the email field', async () => {
    const { fixture, el, http } = render();
    fill(el, valid);
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await fixture.whenStable();

    http
      .expectOne('/api/auth/register')
      .flush(
        { title: 'Conflict', errors: { email: ['An account with this email already exists.'] } },
        { status: 409, statusText: 'Conflict' },
      );
    await fixture.whenStable();

    expect(el.querySelector('#email-error')?.textContent).toContain(
      'An account with this email already exists.',
    );
  });

  it('goes to Login with the success message after registering', async () => {
    const { fixture, el, http } = render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fill(el, valid);
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await fixture.whenStable();

    const request = http.expectOne('/api/auth/register');
    expect(request.request.body).toEqual({ ...valid, phoneNumber: null });
    request.flush({ message: 'Account created.' }, { status: 201, statusText: 'Created' });

    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { notice: 'registered' } });
  });
});
