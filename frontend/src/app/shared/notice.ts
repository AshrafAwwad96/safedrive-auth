import { Component, input } from '@angular/core';
import { ICON_ALERT, ICON_CHECK, ICON_INFO } from './icons';

/** One look for every success, error and information message. Errors are announced by screen readers. */
@Component({
  selector: 'app-notice',
  template: `
    <div
      class="sd-alert"
      [class.sd-alert-success]="kind() === 'success'"
      [class.sd-alert-error]="kind() === 'error'"
      [class.sd-alert-info]="kind() === 'info'"
      [attr.role]="kind() === 'error' ? 'alert' : 'status'"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path [attr.d]="icon()" />
      </svg>
      <div><ng-content /></div>
    </div>
  `,
})
export class Notice {
  readonly kind = input<'success' | 'error' | 'info'>('info');

  protected icon(): string {
    return this.kind() === 'success' ? ICON_CHECK : this.kind() === 'error' ? ICON_ALERT : ICON_INFO;
  }
}
