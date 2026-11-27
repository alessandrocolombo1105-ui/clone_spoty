import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { PlaylistsApi } from '../api/apis';
import { Playlist, PlaylistInput } from '../models';
import { errorMessage } from '../utils/errors';

/** Stato delle playlist dell'utente, mostrate nella sidebar. */
@Injectable({ providedIn: 'root' })
export class PlaylistService {
  private readonly api = inject(PlaylistsApi);

  readonly playlists = signal<Playlist[]>([]);
  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);

  load(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    this.api.list().subscribe({
      next: (list) => {
        this.playlists.set(list);
        this.loaded.set(true);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(errorMessage(e, 'Non è stato possibile caricare le playlist'));
        this.loading.set(false);
      },
    });
  }

  find(id: number): Playlist | undefined {
    return this.playlists().find((p) => p.id === id);
  }

  create(input: PlaylistInput): Observable<Playlist> {
    return this.api.create(input).pipe(tap((p) => this.playlists.update((list) => [...list, p])));
  }

  update(id: number, input: PlaylistInput): Observable<Playlist> {
    return this.api.update(id, input).pipe(tap((p) => this.replace(p)));
  }

  delete(id: number): Observable<void> {
    return this.api.delete(id).pipe(tap(() => this.playlists.update((list) => list.filter((p) => p.id !== id))));
  }

  addSong(id: number, songId: number): Observable<Playlist> {
    return this.api.addSong(id, songId).pipe(tap((p) => this.replace(p)));
  }

  removeSong(id: number, songId: number): Observable<Playlist> {
    return this.api.removeSong(id, songId).pipe(tap((p) => this.replace(p)));
  }

  reset(): void {
    this.playlists.set([]);
    this.loaded.set(false);
    this.error.set(null);
  }

  private replace(playlist: Playlist): void {
    this.playlists.update((list) => list.map((p) => (p.id === playlist.id ? playlist : p)));
  }
}
