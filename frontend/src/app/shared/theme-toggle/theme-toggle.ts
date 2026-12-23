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
      (click)="toggle($event)"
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
    .swap app-icon { grid-area: 1 / 1; transition: transform 0.6s var(--spring), opacity 0.3s; }
    .swap app-icon:last-child { transform: translateY(130%) rotate(-120deg); opacity: 0; }
    .swap.dark app-icon:first-child { transform: translateY(-130%) rotate(120deg); opacity: 0; }
    .swap.dark app-icon:last-child { transform: none; opacity: 1; }
  `,
})
export class ThemeToggle {
  protected readonly theme = inject(ThemeService);
  protected readonly isDark = computed(() => this.theme.theme() === 'dark');
  protected readonly label = computed(() => (this.isDark() ? 'Passa al tema chiaro' : 'Passa al tema scuro'));

  protected toggle(event: MouseEvent): void {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    this.theme.toggle({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  }
}
