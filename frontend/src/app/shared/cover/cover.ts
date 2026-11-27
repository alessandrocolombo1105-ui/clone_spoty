import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { hashString } from '../../core/utils/format';
import { Icon } from '../icon/icon';

/**
 * Copertina del brano. Se manca, un'opera generata in modo stabile da titolo e artista:
 * gradiente a tre colori (gli stessi dello sfondo ambientale) con solchi da vinile.
 */
@Component({
  selector: 'app-cover',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.--cover-size]': "size() + 'px'",
    '[class.fluid]': 'fluid()',
  },
  template: `
    @if (src()) {
      <img [src]="src()" alt="" loading="lazy" decoding="async" />
    } @else {
      <span class="placeholder" [style.background]="gradient()">
        <span class="grooves"></span>
        <app-icon name="music" [size]="iconSize()" [stroke]="1.5" />
      </span>
    }
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      flex-shrink: 0;
      width: var(--cover-size);
      height: var(--cover-size);
      border-radius: calc(var(--cover-size) * 0.16);
      overflow: hidden;
      background: var(--surface-3);
      box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.08);
    }
    :host(.fluid) { width: 100%; height: auto; aspect-ratio: 1; border-radius: inherit; }
    img, .placeholder { width: 100%; height: 100%; display: grid; place-items: center; object-fit: cover; }
    .placeholder { position: relative; color: rgb(255 255 255 / 0.92); }
    .placeholder app-icon { position: relative; filter: drop-shadow(0 4px 12px rgb(0 0 0 / 0.25)); }
    .grooves {
      position: absolute;
      inset: 0;
      background:
        radial-gradient(circle at 30% 18%, rgb(255 255 255 / 0.38), transparent 42%),
        repeating-radial-gradient(circle at 115% 115%, rgb(255 255 255 / 0.07) 0 1px, transparent 1px 7px);
      mix-blend-mode: soft-light;
    }
  `,
})
export class Cover {
  readonly src = input<string | null>(null);
  readonly seed = input('');
  readonly size = input(44);
  /** Occupa tutta la larghezza del contenitore (quadrata). */
  readonly fluid = input(false);

  protected readonly iconSize = computed(() => (this.fluid() ? 44 : Math.max(14, Math.round(this.size() * 0.36))));
  protected readonly gradient = computed(() => {
    const h = hashString(this.seed()) % 360;
    return [
      `radial-gradient(circle at 85% 90%, hsl(${(h + 290) % 360} 82% 56%), transparent 60%)`,
      `radial-gradient(circle at 10% 10%, hsl(${(h + 48) % 360} 86% 62%), transparent 65%)`,
      `linear-gradient(135deg, hsl(${h} 80% 58%), hsl(${(h + 30) % 360} 70% 36%))`,
    ].join(', ');
  });
}
