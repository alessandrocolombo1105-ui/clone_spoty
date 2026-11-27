import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Song } from '../../../core/models';
import { Cover } from '../../../shared/cover/cover';
import { Icon } from '../../../shared/icon/icon';
import { IconName } from '../../../shared/icon/icons';
import { TiltDirective } from '../../../shared/interactions/tilt.directive';

/**
 * Arte dell'intestazione: le ultime copertine a ventaglio, che si aprono al passaggio
 * del mouse. Senza brani mostra un'icona su gradiente.
 */
@Component({
  selector: 'app-cover-stack',
  imports: [Cover, Icon, TiltDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack" appTilt="14" [class]="'stack variant-' + variant()">
      @for (song of covers(); track song.id; let i = $index) {
        <div class="sheet" [style.--k]="i - (covers().length - 1) / 2" [style.--z]="i">
          <app-cover [src]="song.coverUrl" [seed]="song.title + song.artist" [fluid]="true" />
        </div>
      } @empty {
        <div class="sheet solo">
          <app-icon [name]="icon()" [size]="64" [stroke]="1.5" [filled]="icon() === 'heart'" />
        </div>
      }
    </div>
  `,
  styles: `
    :host { display: block; width: 220px; height: 220px; flex-shrink: 0; margin-left: 40px; }
    .stack {
      --rx: 0deg; --ry: 0deg;
      position: relative; width: 100%; height: 100%;
      transform: perspective(900px) rotateX(var(--rx)) rotateY(var(--ry));
      transition: transform 0.5s var(--ease);
    }
    .sheet {
      position: absolute; inset: 0;
      border-radius: 26px; overflow: hidden;
      box-shadow: 0 24px 50px -20px rgb(0 0 0 / 0.6), inset 0 0 0 1px rgb(255 255 255 / 0.1);
      transform: translateX(calc(var(--k) * 18px)) rotate(calc(var(--k) * 6deg)) scale(calc(0.9 + var(--z) * 0.025));
      transition: transform 0.6s var(--spring);
      z-index: var(--z);
      animation: deal 0.8s var(--spring) backwards;
      animation-delay: calc(var(--z) * 70ms);
    }
    .stack:hover .sheet {
      transform: translateX(calc(var(--k) * 46px)) translateY(calc(var(--k) * var(--k) * 4px)) rotate(calc(var(--k) * 12deg));
    }
    .solo {
      display: grid; place-items: center; color: #fff; transform: none;
      background:
        radial-gradient(circle at 30% 20%, rgb(255 255 255 / 0.35), transparent 45%),
        conic-gradient(from 210deg, var(--amb-1), var(--amb-2), var(--amb-3), var(--amb-1));
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.35), 0 30px 70px -24px color-mix(in srgb, var(--amb-1) 80%, transparent);
    }
    .variant-liked .solo {
      background: radial-gradient(circle at 30% 20%, rgb(255 255 255 / 0.35), transparent 45%), conic-gradient(from 200deg, #ff7ab8, #ff3d8b, #a238ff, #ff7ab8);
    }
    .variant-playlist .solo {
      background: radial-gradient(circle at 30% 20%, rgb(255 255 255 / 0.35), transparent 45%), conic-gradient(from 200deg, #34e0b4, #138a7a, #2f8cff, #34e0b4);
    }
    .stack:hover .solo { transform: scale(1.04) rotate(-3deg); }
    @keyframes deal { from { opacity: 0; transform: translateY(30px) rotate(0) scale(0.8); } }
    @media (max-width: 860px) { :host { width: 140px; height: 140px; margin-left: 44px; } }
  `,
})
export class CoverStack {
  readonly songs = input<Song[]>([]);
  readonly icon = input<IconName>('library');
  readonly variant = input<'library' | 'liked' | 'playlist'>('library');

  protected readonly covers = computed(() => this.songs().slice(0, 5).reverse());
}
