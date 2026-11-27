import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { SongsApi } from '../api/apis';
import { Song } from '../models';
import { PlayerService } from '../player/player.service';
import { ToastService } from '../ui/toast.service';
import { errorMessage } from '../utils/errors';

/** Stato della libreria dell'utente: elenco brani, preferiti e ricerca. */
@Injectable({ providedIn: 'root' })
export class LibraryService {
  private readonly api = inject(SongsApi);
  private readonly player = inject(PlayerService);
  private readonly toast = inject(ToastService);

  readonly songs = signal<Song[]>([]);
  readonly loading = signal(false);
  readonly loaded = signal(false);
  readonly error = signal<string | null>(null);
  readonly query = signal('');

  readonly liked = computed(() => this.songs().filter((s) => s.liked));
  readonly totalBytes = computed(() => this.songs().reduce((sum, s) => sum + s.fileSizeBytes, 0));

  load(): void {
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    this.api.list().subscribe({
      next: (songs) => {
        this.songs.set(songs);
        this.loaded.set(true);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(errorMessage(e, 'Non è stato possibile caricare la libreria'));
        this.loading.set(false);
      },
    });
  }

  add(song: Song): void {
    this.songs.update((list) => [song, ...list.filter((s) => s.id !== song.id)]);
  }

  remove(song: Song): Observable<void> {
    return this.api.delete(song.id).pipe(
      tap(() => {
        this.songs.update((list) => list.filter((s) => s.id !== song.id));
        this.player.removeSong(song.id);
      }),
    );
  }

  /** Aggiornamento ottimistico: il cuore cambia subito, si annulla se il server risponde errore. */
  toggleLike(song: Song): void {
    const liked = !song.liked;
    this.patch(song.id, { liked });
    this.api.setLiked(song.id, liked).subscribe({
      error: (e: unknown) => {
        this.patch(song.id, { liked: !liked });
        this.toast.show(errorMessage(e, 'Impossibile aggiornare i preferiti'), 'error');
      },
    });
  }

  isLiked(id: number): boolean {
    return this.songs().some((s) => s.id === id && s.liked);
  }

  reset(): void {
    this.songs.set([]);
    this.loaded.set(false);
    this.error.set(null);
    this.query.set('');
  }

  private patch(id: number, changes: Partial<Song>): void {
    this.songs.update((list) => list.map((s) => (s.id === id ? { ...s, ...changes } : s)));
  }
}

export function filterSongs(songs: Song[], query: string): Song[] {
  const q = query.trim().toLowerCase();
  if (!q) return songs;
  return songs.filter((s) =>
    [s.title, s.artist, s.album ?? '', s.genre ?? ''].some((field) => field.toLowerCase().includes(q)),
  );
}
