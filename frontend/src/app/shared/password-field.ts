import { Component, computed, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

/** A labelled password input, hidden by default, with a Show / Hide button and its error under it. */
@Component({
  selector: 'app-password-field',
  imports: [ReactiveFormsModule],
  template: `
    <label class="form-label" [for]="inputId()">{{ label() }}</label>
    <div class="wrap">
      <input
        class="form-control"
        [id]="inputId()"
        [type]="visible() ? 'text' : 'password'"
        [formControl]="control()"
        [attr.autocomplete]="autocomplete()"
        [class.is-invalid]="!!error()"
        [attr.aria-invalid]="!!error()"
        [attr.aria-describedby]="describedBy()"
      />
      <button
        type="button"
        class="toggle"
        (click)="visible.set(!visible())"
        [attr.aria-label]="visible() ? 'Hide password' : 'Show password'"
        [attr.aria-pressed]="visible()"
        [attr.aria-controls]="inputId()"
      >
        {{ visible() ? 'Hide' : 'Show' }}
      </button>
    </div>
    @if (error()) {
      <div class="invalid-feedback" [id]="inputId() + '-error'">{{ error() }}</div>
    } @else if (hint()) {
      <div class="form-text" [id]="inputId() + '-hint'">{{ hint() }}</div>
    }
  `,
  styles: `
    .wrap {
      position: relative;
    }
    .form-control {
      padding-right: 4.25rem;
    }
    .form-control.is-invalid {
      padding-right: 4.25rem;
    }
    .toggle {
      position: absolute;
      top: 50%;
      right: 0.5rem;
      transform: translateY(-50%);
      border: 0;
      border-radius: 6px;
      padding: 0.25rem 0.5rem;
      background: transparent;
      color: var(--sd-primary);
      font-size: 0.8125rem;
      font-weight: 600;
    }
    .toggle:hover,
    .toggle:focus-visible {
      background: var(--sd-primary-soft);
    }
  `,
})
export class PasswordField {
  readonly control = input.required<FormControl<string>>();
  readonly inputId = input.required<string>();
  readonly label = input.required<string>();
  readonly autocomplete = input<string>('current-password');
  readonly error = input<string | null>(null);
  readonly hint = input<string>('');

  protected readonly visible = signal(false);
  protected readonly describedBy = computed(() =>
    this.error() ? `${this.inputId()}-error` : this.hint() ? `${this.inputId()}-hint` : null,
  );
}
