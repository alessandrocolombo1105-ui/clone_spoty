import { ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';
import { APP_NAME, GENRES } from '../../../core/config';
import { Icon } from '../../../shared/icon/icon';
import { ThemeToggle } from '../../../shared/theme-toggle/theme-toggle';

/**
 * Layout comune a login e registrazione: a sinistra una scena animata (aurore che
 * seguono il mouse, vinile che gira, generi che scorrono), a destra il form in vetro.
 */
@Component({
  selector: 'app-auth-layout',
  imports: [Icon, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
  host: { '(pointermove)': 'onPointer($event)' },
})
export class AuthLayout {
  readonly heading = input.required<string>();
  readonly subheading = input('');
  protected readonly appName = APP_NAME;
  protected readonly year = new Date().getFullYear();
  protected readonly genres = [...GENRES, ...GENRES];
  protected readonly bars = Array.from({ length: 22 }, (_, i) => i);

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Posizione del mouse (-1..1): sposta aurore e vinile in parallasse. */
  protected onPointer(event: PointerEvent): void {
    if (event.pointerType === 'touch') return;
    const x = (event.clientX / innerWidth) * 2 - 1;
    const y = (event.clientY / innerHeight) * 2 - 1;
    this.el.style.setProperty('--px', x.toFixed(3));
    this.el.style.setProperty('--py', y.toFixed(3));
  }
}
