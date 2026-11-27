import { Injectable, signal } from '@angular/core';
import { PlaylistInput } from '../models';

export interface PlaylistDialogOptions {
  /** Valori iniziali: se presenti la finestra è in modalità "modifica". */
  initial?: PlaylistInput;
}

interface PlaylistDialogRequest extends PlaylistDialogOptions {
  resolve: (value: PlaylistInput | null) => void;
}

/** Apre la finestra per creare o rinominare una playlist e restituisce i dati inseriti. */
@Injectable({ providedIn: 'root' })
export class PlaylistDialogService {
  readonly request = signal<PlaylistDialogRequest | null>(null);

  open(options: PlaylistDialogOptions = {}): Promise<PlaylistInput | null> {
    this.request()?.resolve(null);
    return new Promise((resolve) => this.request.set({ ...options, resolve }));
  }

  answer(value: PlaylistInput | null): void {
    const request = this.request();
    if (!request) return;
    this.request.set(null);
    request.resolve(value);
  }
}
