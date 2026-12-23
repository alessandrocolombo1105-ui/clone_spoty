import { Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

const THEME_KEY = 'cs.theme';

interface ViewTransition {
  finished: Promise<void>;
}
type DocumentWithTransitions = Document & { startViewTransition?: (update: () => void) => ViewTransition };

/**
 * Tema chiaro/scuro. Il valore iniziale viene già applicato da uno script in index.html
 * (evita il "lampo" di colore al caricamento); qui lo si legge e lo si cambia.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>(initialTheme());

  constructor() {
    this.apply(this.theme());
  }

  /** Cambia tema; se si passa il punto del click, il nuovo tema si apre come un cerchio da lì. */
  toggle(origin?: { x: number; y: number }): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    const doc = document as DocumentWithTransitions;
    const root = document.documentElement;
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const update = () => {
      this.apply(next);
      this.theme.set(next);
    };

    if (doc.startViewTransition && !reduceMotion) {
      const x = origin?.x ?? innerWidth / 2;
      const y = origin?.y ?? 0;
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.style.setProperty('--vt-x', `${x}px`);
      root.style.setProperty('--vt-y', `${y}px`);
      root.style.setProperty('--vt-r', `${radius}px`);
      root.classList.add('theme-reveal');
      doc.startViewTransition(update).finished.finally(() => root.classList.remove('theme-reveal'));
    } else {
      update();
    }

    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* ignore */
    }
  }

  private apply(theme: Theme): void {
    document.documentElement.dataset['theme'] = theme;
  }
}

function initialTheme(): Theme {
  const current = document.documentElement.dataset['theme'];
  if (current === 'light' || current === 'dark') return current;
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
