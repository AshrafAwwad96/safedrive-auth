import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/** The same rules as the backend (Contracts/AuthContracts.cs → Rules). */
export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const PHONE_PATTERN = /^\+?[0-9]{7,15}$/;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 100;

/** Group validator: sets "mismatch" on the confirm field when it differs from the password field. */
export function passwordsMatch(passwordKey = 'password', confirmKey = 'confirmPassword'): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const password = group.get(passwordKey);
    const confirm = group.get(confirmKey);
    if (!password || !confirm) return null;

    const others = { ...(confirm.errors ?? {}) };
    delete others['mismatch'];
    if (confirm.value && password.value !== confirm.value) {
      confirm.setErrors({ ...others, mismatch: true });
      return null;
    }
    confirm.setErrors(Object.keys(others).length ? others : null);
    return null;
  };
}

/** Messages for the Angular validator keys, per field label. */
export function errorMessage(control: AbstractControl | null, label: string): string | null {
  if (!control || !control.errors || !(control.touched || control.dirty)) return null;
  const e = control.errors;
  if (e['server']) return e['server'] as string;
  if (e['required']) return `${label} is required.`;
  if (e['pattern'] && label === 'Email') return 'Enter a valid email address.';
  if (e['pattern'] && label === 'Phone number') return 'Use 7 to 15 digits, optionally starting with +.';
  if (e['minlength'] && label.includes('assword'))
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  if (e['minlength']) return `${label} must be at least ${e['minlength'].requiredLength} characters.`;
  if (e['maxlength']) return `${label} must be at most ${e['maxlength'].requiredLength} characters.`;
  if (e['mismatch']) return 'Passwords do not match.';
  return `${label} is not valid.`;
}
