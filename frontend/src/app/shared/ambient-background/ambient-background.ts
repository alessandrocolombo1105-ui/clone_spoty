import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AmbientService } from '../../core/ui/ambient.service';

/**
 * Sfondo vivo dell'app: tre "aurore" nei colori del brano che si muovono lentamente,
 * pulsano con i bassi (--beat) e una grana fine che dà profondità.
 */
@Component({
  selector: 'app-ambient-background',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="aurora a1"></div>
    <div class="aurora a2"></div>
    <div class="aurora a3"></div>
    <div class="grain"></div>
  `,
  styles: `
    :host {
      position: fixed;
      inset: 0;
      z-index: 0;
      overflow: hidden;
      pointer-events: none;
      background: var(--bg);
    }
    .aurora {
      position: absolute;
      width: 70vmax;
      height: 70vmax;
      border-radius: 50%;
      opacity: var(--aurora-opacity);
      will-change: transform;
      transition: opacity 1s;
    }
    .a1 {
      top: -30vmax; left: -20vmax;
      background: radial-gradient(closest-side, var(--amb-1), transparent);
      animation: drift-1 26s ease-in-out infinite alternate;
    }
    .a2 {
      bottom: -35vmax; right: -25vmax;
      background: radial-gradient(closest-side, var(--amb-2), transparent);
      animation: drift-2 32s ease-in-out infinite alternate;
    }
    .a3 {
      top: 20vmax; left: 35vw;
      width: 50vmax; height: 50vmax;
      background: radial-gradient(closest-side, var(--amb-3), transparent);
      opacity: calc(var(--aurora-opacity) * 0.7);
      animation: drift-3 22s ease-in-out infinite alternate;
    }
    .a1, .a2, .a3 { scale: calc(1 + var(--beat, 0) * 0.12); transition: scale 0.12s linear, opacity 1s; }
    .grain {
      position: absolute;
      inset: -50%;
      opacity: var(--grain-opacity);
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
      mix-blend-mode: overlay;
    }
    @keyframes drift-1 { to { transform: translate(18vw, 12vh) rotate(25deg); } }
    @keyframes drift-2 { to { transform: translate(-16vw, -10vh) rotate(-20deg); } }
    @keyframes drift-3 { to { transform: translate(-22vw, 14vh); } }
  `,
})
export class AmbientBackground {
  // Istanziato qui: inizia a seguire il brano in riproduzione.
  protected readonly ambient = inject(AmbientService);
}
