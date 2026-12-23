import { Injectable, signal } from '@angular/core';

export interface PortalScene {
  title: string;
  subtitle: string;
  /** Centro da cui si apre il portale (px). */
  x: number;
  y: number;
  phase: 'in' | 'out';
}

export interface PortalOptions {
  title: string;
  subtitle: string;
  /** Elemento da cui parte l'animazione (es. il bottone premuto). */
  origin?: Element | null;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Transizione "portale" tra login e app (e al logout): il liquido si apre a cerchio dal
 * bottone, compare il saluto, sotto avviene la navigazione e infine il portale si dissolve
 * mentre i pannelli dell'app entrano in scena.
 */
@Injectable({ providedIn: 'root' })
export class PortalService {
  readonly scene = signal<PortalScene | null>(null);

  async play(options: PortalOptions, action: () => unknown): Promise<void> {
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || this.scene()) {
      await action();
      return;
    }

    const rect = options.origin?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : innerHeight / 2;
    const root = document.documentElement;

    this.scene.set({ title: options.title, subtitle: options.subtitle, x, y, phase: 'in' });
    await wait(1250);

    // I pannelli della pagina di destinazione aspettano un attimo prima di entrare
    root.style.setProperty('--enter-delay', '0.3s');
    await action();
    await wait(350);

    this.scene.update((s) => (s ? { ...s, phase: 'out' } : s));
    await wait(950);
    this.scene.set(null);
    setTimeout(() => root.style.removeProperty('--enter-delay'), 1200);
  }
}
