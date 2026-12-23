import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PortalService } from '../../core/ui/portal.service';
import { Liquid } from '../liquid/liquid';

/** Scena a schermo intero della transizione d'ingresso/uscita (vedi PortalService). */
@Component({
  selector: 'app-portal',
  imports: [Liquid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (portal.scene(); as s) {
      <div
        class="portal"
        [class.out]="s.phase === 'out'"
        [style.--x.px]="s.x"
        [style.--y.px]="s.y"
        role="status"
        aria-live="polite"
      >
        <app-liquid class="portal-liquid" [speed]="2.2" [scale]="0.85" [quality]="0.45" [dark]="true" />
        <div class="veil"></div>
        <div class="rings"><i></i><i></i><i></i></div>

        <div class="content">
          <span class="mark"><i></i><i></i><i></i><i></i></span>
          <h1 class="title" [attr.aria-label]="s.title">
            @for (ch of letters(s.title); track $index) {
              <span aria-hidden="true" [style.--i]="$index">{{ ch }}</span>
            }
          </h1>
          <p class="subtitle">{{ s.subtitle }}</p>
          <div class="bar"><span></span></div>
        </div>
      </div>
    }
  `,
  styleUrl: './portal.scss',
})
export class Portal {
  protected readonly portal = inject(PortalService);

  protected letters(text: string): string[] {
    return [...text].map((ch) => (ch === ' ' ? ' ' : ch));
  }
}
