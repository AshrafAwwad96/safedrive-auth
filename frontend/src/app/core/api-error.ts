import { HttpErrorResponse } from '@angular/common/http';
import { FormGroup } from '@angular/forms';

export interface ApiError {
  status: number;
  message: string;
  /** Field name (camelCase, as in the form) → first message. */
  fields: Record<string, string>;
}

/** Reads the API's ProblemDetails / ValidationProblemDetails into one message plus per-field messages. */
export function readApiError(error: unknown): ApiError {
  if (!(error instanceof HttpErrorResponse)) {
    return { status: 0, message: 'Something went wrong. Please try again.', fields: {} };
  }
  if (error.status === 0) {
    return { status: 0, message: 'Cannot reach the server. Check that the API is running.', fields: {} };
  }
  if (error.status === 429) {
    return { status: 429, message: 'Too many attempts. Wait a minute and try again.', fields: {} };
  }

  const body = (error.error ?? {}) as { detail?: string; title?: string; errors?: Record<string, string[]> };
  const fields: Record<string, string> = {};
  for (const [key, messages] of Object.entries(body.errors ?? {})) {
    if (messages?.length) fields[key.charAt(0).toLowerCase() + key.slice(1)] = messages[0];
  }
  const message =
    body.detail ??
    (Object.keys(fields).length ? 'Please fix the highlighted fields.' : body.title) ??
    'Request failed.';
  return { status: error.status, message, fields };
}

/** Shows the server's field messages next to the matching inputs. Returns true if any field matched. */
export function applyFieldErrors(form: FormGroup, fields: Record<string, string>): boolean {
  let matched = false;
  for (const [name, message] of Object.entries(fields)) {
    const control = form.get(name);
    if (control) {
      control.setErrors({ ...(control.errors ?? {}), server: message });
      control.markAsTouched();
      matched = true;
    }
  }
  return matched;
}
