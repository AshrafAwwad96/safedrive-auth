import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { applyFieldErrors, readApiError } from '../../core/api-error';
import { AuthService, LoginNotice } from '../../core/auth.service';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  errorMessage,
  passwordsMatch,
} from '../../core/validation';
import { AuthLayout } from '../../shared/auth-layout';
import { Notice } from '../../shared/notice';
import { PasswordField } from '../../shared/password-field';

type LinkState = 'checking' | 'valid' | 'invalid';

/** Opened from the link in the email: /reset-password?token=… */
@Component({
  selector: 'app-reset-password',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Notice, PasswordField],
  templateUrl: './reset-password.html',
})
export class ResetPasswordPage implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly token = input<string>();

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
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

  protected readonly link = signal<LinkState>('checking');
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = errorMessage;
  protected readonly minLength = PASSWORD_MIN_LENGTH;

  ngOnInit(): void {
    const token = this.token();
    if (!token) {
      this.link.set('invalid');
      return;
    }
    // Check the link first, so an old or used link says so before the user types a new password.
    this.auth.validateResetToken(token).subscribe({
      next: () => this.link.set('valid'),
      error: () => this.link.set('invalid'),
    });
  }

  submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.form.disable();
    const { password, confirmPassword } = this.form.getRawValue();
    this.auth.resetPassword({ token: this.token() ?? '', password, confirmPassword }).subscribe({
      next: () =>
        void this.router.navigate(['/login'], { queryParams: { notice: 'reset' satisfies LoginNotice } }),
      error: (error: unknown) => {
        this.submitting.set(false);
        this.form.enable();
        const problem = readApiError(error);
        if (applyFieldErrors(this.form, problem.fields)) return;
        if (problem.status === 400) {
          // The link expired or was used while the page was open.
          this.link.set('invalid');
          return;
        }
        this.error.set(problem.message);
      },
    });
  }
}
