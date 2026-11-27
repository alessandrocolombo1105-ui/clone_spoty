import { Injectable, signal } from '@angular/core';

export type LibraryView = 'list' | 'grid';

const VIEW_KEY = 'cs.view';

/** Stato dell'interfaccia condiviso tra i componenti: overlay aperti e vista della libreria. */
@Injectable({ providedIn: 'root' })
export class LayoutService {
  readonly nowPlayingOpen = signal(false);
  readonly paletteOpen = signal(false);
  readonly view = signal<LibraryView>(readView());

  setView(view: LibraryView): void {
    this.view.set(view);
    try {
      localStorage.setItem(VIEW_KEY, view);
    } catch {
      /* ignore */
    }
  }
}

function readView(): LibraryView {
  try {
    return localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}
