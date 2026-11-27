import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ThemeService } from '../../core/ui/theme.service';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-theme-toggle',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="btn-icon toggle"
      (click)="theme.toggle()"
      [attr.aria-label]="label()"
      [attr.title]="label()"
    >
      <span class="swap" [class.dark]="isDark()">
        <app-icon name="sun" [size]="18" />
        <app-icon name="moon" [size]="18" />
      </span>
    </button>
  `,
  styles: `
    .toggle { overflow: hidden; }
    .swap { display: grid; place-items: center; }
    .swap app-icon { grid-area: 1 / 1; transition: transform 0.45s var(--ease), opacity 0.3s; }
    .swap app-icon:last-child { transform: translateY(120%) rotate(-90deg); opacity: 0; }
    .swap.dark app-icon:first-child { transform: translateY(-120%) rotate(90deg); opacity: 0; }
    .swap.dark app-icon:last-child { transform: none; opacity: 1; }
  `,
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
  protected readonly isDark = computed(() => this.theme.theme() === 'dark');
  protected readonly label = computed(() => (this.isDark() ? 'Passa al tema chiaro' : 'Passa al tema scuro'));
}
