import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { applyFieldErrors, readApiError } from '../../core/api-error';
import { AuthService, LoginNotice } from '../../core/auth.service';
import {
  EMAIL_PATTERN,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  PHONE_PATTERN,
  errorMessage,
  passwordsMatch,
} from '../../core/validation';
import { AuthLayout } from '../../shared/auth-layout';
import { Notice } from '../../shared/notice';
import { PasswordField } from '../../shared/password-field';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Notice, PasswordField],
  templateUrl: './register.html',
})
export class RegisterPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      fullName: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(100)]],
      email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN), Validators.maxLength(256)]],
      phoneNumber: ['', [Validators.pattern(PHONE_PATTERN)]],
      password: [
        '',
        [
          Validators.required,
          Validators.minLength(PASSWORD_MIN_LENGTH),
          Validators.maxLength(PASSWORD_MAX_LENGTH),
        ],
      ],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch() },
  );

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = errorMessage;
  protected readonly minLength = PASSWORD_MIN_LENGTH;

  submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.form.disable();
    const value = this.form.getRawValue();
    this.auth
      .register({
        fullName: value.fullName.trim(),
        email: value.email.trim(),
        phoneNumber: value.phoneNumber.trim() || null,
        password: value.password,
        confirmPassword: value.confirmPassword,
      })
      .subscribe({
        next: () =>
          void this.router.navigate(['/login'], {
            queryParams: { notice: 'registered' satisfies LoginNotice },
          }),
        error: (error: unknown) => {
          this.submitting.set(false);
          this.form.enable();
          const problem = readApiError(error);
          // A duplicate email (409) and backend validation (400) come back per field: show them next to the input.
          if (!applyFieldErrors(this.form, problem.fields)) this.error.set(problem.message);
        },
      });
  }
}
