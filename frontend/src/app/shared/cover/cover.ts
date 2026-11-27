import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { hashString } from '../../core/utils/format';
import { Icon } from '../icon/icon';

/** Copertina del brano; se manca, un gradiente generato in modo stabile dal titolo. */
@Component({
  selector: 'app-cover',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.--cover-size]': "size() + 'px'" },
  template: `
    @if (src()) {
      <img [src]="src()" alt="" loading="lazy" decoding="async" />
    } @else {
      <span class="placeholder" [style.background]="gradient()">
        <app-icon name="music" [size]="iconSize()" [stroke]="1.6" />
      </span>
    }
  `,
  styles: `
    :host {
      display: block;
      flex-shrink: 0;
      width: var(--cover-size);
      height: var(--cover-size);
      border-radius: calc(var(--cover-size) * 0.14);
      overflow: hidden;
      background: var(--surface-3);
      box-shadow: inset 0 0 0 1px var(--border);
    }
    img, .placeholder { width: 100%; height: 100%; display: grid; place-items: center; object-fit: cover; }
    .placeholder { color: rgb(255 255 255 / 0.85); }
  `,
})
export class Cover {
  readonly src = input<string | null>(null);
  readonly seed = input('');
  readonly size = input(44);

  protected readonly iconSize = computed(() => Math.round(this.size() * 0.38));
  protected readonly gradient = computed(() => {
    const hue = hashString(this.seed()) % 360;
    return `linear-gradient(135deg, hsl(${hue} 62% 62%), hsl(${(hue + 48) % 360} 58% 42%))`;
  });
}
