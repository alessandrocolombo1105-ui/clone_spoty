import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './core/ui/theme.service';
import { Portal } from './shared/portal/portal';
import { Toasts } from './shared/toasts/toasts';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Toasts, Portal],
  template: `<router-outlet /><app-toasts /><app-portal />`,
})
export class App {
  constructor() {
    inject(ThemeService);
  }
}
