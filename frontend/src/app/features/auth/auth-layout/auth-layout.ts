import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { APP_NAME } from '../../../core/config';
import { Icon } from '../../../shared/icon/icon';
import { ThemeToggle } from '../../../shared/theme-toggle/theme-toggle';

/** Layout comune a login e registrazione: pannello artistico a sinistra, form a destra. */
@Component({
  selector: 'app-auth-layout',
  imports: [Icon, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
})
export class AuthLayout {
  readonly heading = input.required<string>();
  readonly subheading = input('');
  protected readonly appName = APP_NAME;
  protected readonly year = new Date().getFullYear();
}
