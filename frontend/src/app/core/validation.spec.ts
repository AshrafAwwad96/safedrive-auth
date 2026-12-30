import { FormControl, FormGroup, Validators } from '@angular/forms';
import { EMAIL_PATTERN, errorMessage, passwordsMatch } from './validation';

describe('validation', () => {
  it('flags different passwords on the confirm field and clears it once they match', () => {
    const form = new FormGroup(
      {
        password: new FormControl('Secret123'),
        confirmPassword: new FormControl('Secret124', Validators.required),
      },
      { validators: passwordsMatch() },
    );
    expect(form.controls.confirmPassword.hasError('mismatch')).toBe(true);

    form.controls.confirmPassword.setValue('Secret123');
    expect(form.controls.confirmPassword.errors).toBeNull();
    expect(form.valid).toBe(true);
  });

  it('accepts real emails and rejects malformed ones', () => {
    expect(EMAIL_PATTERN.test('ali@mail.com')).toBe(true);
    expect(EMAIL_PATTERN.test('ali@mail')).toBe(false);
    expect(EMAIL_PATTERN.test('ali mail.com')).toBe(false);
  });

  it('writes one clear message per rule, only after the field was touched', () => {
    const control = new FormControl('abc', Validators.minLength(8));
    expect(errorMessage(control, 'Password')).toBeNull();

    control.markAsTouched();
    expect(errorMessage(control, 'Password')).toBe('Password must be at least 8 characters.');

    control.setErrors({ server: 'An account with this email already exists.' });
    expect(errorMessage(control, 'Email')).toBe('An account with this email already exists.');
  });
});
