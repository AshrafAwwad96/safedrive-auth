import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { readApiError } from '../../core/api-error';
import { AuthService } from '../../core/auth.service';
import { EMAIL_PATTERN, errorMessage } from '../../core/validation';
import { AuthLayout } from '../../shared/auth-layout';
import { Notice } from '../../shared/notice';

@Component({
  selector: 'app-forgot-password',
  imports: [ReactiveFormsModule, RouterLink, AuthLayout, Notice],
  templateUrl: './forgot-password.html',
})
export class ForgotPasswordPage {
  private readonly auth = inject(AuthService);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.pattern(EMAIL_PATTERN)]],
  });

  protected readonly submitting = signal(false);
  /** The API sends the same message whether or not the email has an account. */
  protected readonly sent = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly message = errorMessage;

  submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.form.disable();
    this.auth.forgotPassword(this.form.getRawValue().email.trim()).subscribe({
      next: (response) => {
        this.sent.set(response.message);
        this.submitting.set(false);
      },
      error: (error: unknown) => {
        this.error.set(readApiError(error).message);
        this.submitting.set(false);
        this.form.enable();
      },
    });
  }

  sendAnother(): void {
    this.sent.set(null);
    this.form.enable();
    this.form.reset();
  }
}
