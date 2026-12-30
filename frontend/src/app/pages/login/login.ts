import { Component, computed, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { readApiError } from '../../core/api-error';
import { AuthService, LoginNotice } from '../../core/auth.service';
import { EMAIL_PATTERN, errorMessage } from '../../core/validation';
import { AuthLayout } from '../../shared/auth-layout';
import { Notice } from '../../shared/notice';
import { PasswordField } from '../../shared/password-field';

const NOTICES: Record<LoginNotice, string> = {
  registered: 'Your account was created. Log in to continue.',
  reset: 'Your password was changed. Log in with your new password.',
  'logged-out': 'You have been logged out.',
  expired: 'Your session has ended. Log in again to continue.',
};

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Notice, PasswordField],
  templateUrl: './login.html',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Query parameters (component input binding). */
  readonly notice = input<string>();
  readonly returnUrl = input<string>();

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
    password: ['', [Validators.required]],
  });

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly dismissed = signal(false);
  protected readonly noticeText = computed(() =>
    this.dismissed() ? null : (NOTICES[this.notice() as LoginNotice] ?? null),
  );

  protected readonly message = errorMessage;

  submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.dismissed.set(true);
    this.form.disable();
    const { email, password } = this.form.getRawValue();
    this.auth.login(email.trim(), password).subscribe({
      next: () => void this.router.navigateByUrl(this.safeReturnUrl()),
      error: (error: unknown) => {
        // The API answers "Invalid email or password." for an unknown email and a wrong password alike.
        this.error.set(readApiError(error).message);
        this.submitting.set(false);
        this.form.enable();
        this.form.controls.password.reset();
      },
    });
  }

  /** Only a path inside this app, so a crafted link cannot send the user to another site. */
  private safeReturnUrl(): string {
    const url = this.returnUrl();
    return url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/login')
      ? url
      : '/my-trips';
  }
}
