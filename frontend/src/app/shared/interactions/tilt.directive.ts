import { Directive, ElementRef, inject, input, numberAttribute } from '@angular/core';

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Inclinazione 3D che segue il puntatore. Scrive --rx/--ry (gradi) e --mx/--my (posizione
 * in %) sull'elemento: il CSS decide come usarle (rotazione, riflesso di luce...).
 */
@Directive({
  selector: '[appTilt]',
  host: {
    '(pointermove)': 'onMove($event)',
    '(pointerleave)': 'reset()',
  },
})
export class TiltDirective {
  readonly appTilt = input(8, { transform: (v: unknown) => numberAttribute(v, 8) });
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected onMove(event: PointerEvent): void {
    if (event.pointerType === 'touch' || reduceMotion()) return;
    const rect = this.el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    const max = this.appTilt();
    const s = this.el.style;
    s.setProperty('--rx', `${((0.5 - y) * max).toFixed(2)}deg`);
    s.setProperty('--ry', `${((x - 0.5) * max).toFixed(2)}deg`);
    s.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    s.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  }

  protected reset(): void {
    const s = this.el.style;
    s.setProperty('--rx', '0deg');
    s.setProperty('--ry', '0deg');
  }
}

/** Effetto "magnetico": l'elemento si sposta leggermente verso il puntatore. */
@Directive({
  selector: '[appMagnetic]',
  host: {
    '(pointermove)': 'onMove($event)',
    '(pointerleave)': 'reset()',
    '[style.transition]': "'translate 0.35s cubic-bezier(0.2, 0.7, 0.2, 1), scale 0.2s, background 0.15s'",
  },
})
export class MagneticDirective {
  readonly appMagnetic = input(6, { transform: (v: unknown) => numberAttribute(v, 6) });
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected onMove(event: PointerEvent): void {
    if (event.pointerType === 'touch' || reduceMotion()) return;
    const rect = this.el.getBoundingClientRect();
    const strength = this.appMagnetic();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2 * strength;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2 * strength;
    this.el.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
  }

  protected reset(): void {
    this.el.style.translate = '0 0';
  }
}
