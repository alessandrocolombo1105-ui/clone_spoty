import { Injectable, signal } from '@angular/core';

export type Theme = 'light' | 'dark';

const THEME_KEY = 'cs.theme';

type DocumentWithTransitions = Document & { startViewTransition?: (update: () => void) => unknown };

/**
 * Tema chiaro/scuro. Il valore iniziale viene già applicato da uno script in index.html
 * (evita il "lampo" bianco al caricamento); qui lo si legge e lo si cambia.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<Theme>(initialTheme());

  constructor() {
    this.apply(this.theme());
  }

  toggle(): void {
    const next: Theme = this.theme() === 'dark' ? 'light' : 'dark';
    const doc = document as DocumentWithTransitions;
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const update = () => {
      this.apply(next);
      this.theme.set(next);
    };
    if (doc.startViewTransition && !reduceMotion) doc.startViewTransition(update);
    else update();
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
