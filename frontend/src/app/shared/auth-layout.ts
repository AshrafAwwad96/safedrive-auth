import { Component, input } from '@angular/core';

/**
 * The frame of the Login, Register and password pages: the SafeDrive panel on the left on large screens, a
 * compact brand bar on phones, and the form card on the right.
 */
@Component({
  selector: 'app-auth-layout',
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.css',
})
export class AuthLayout {
  readonly heading = input.required<string>();
  readonly subheading = input<string>('');
}
