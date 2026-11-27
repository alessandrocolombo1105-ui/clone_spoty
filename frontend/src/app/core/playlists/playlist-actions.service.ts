import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Playlist, Song } from '../models';
import { ConfirmService } from '../ui/confirm.service';
import { PlaylistDialogService } from '../ui/playlist-dialog.service';
import { ToastService } from '../ui/toast.service';
import { errorMessage } from '../utils/errors';
import { PlaylistService } from './playlist.service';

/** Azioni sulle playlist con finestre, conferme e messaggi (usate da sidebar, lista brani e pagina playlist). */
@Injectable({ providedIn: 'root' })
export class PlaylistActions {
  private readonly playlists = inject(PlaylistService);
  private readonly dialog = inject(PlaylistDialogService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  /** Crea una playlist; se c'è un brano lo aggiunge subito, altrimenti apre la nuova playlist. */
  async create(song?: Song): Promise<Playlist | null> {
    const input = await this.dialog.open();
    if (!input) return null;
    try {
      let playlist = await firstValueFrom(this.playlists.create(input));
      if (song) {
        playlist = await firstValueFrom(this.playlists.addSong(playlist.id, song.id));
        this.toast.show(`Aggiunto a “${playlist.name}”`, 'success');
      } else {
        this.toast.show('Playlist creata', 'success');
        void this.router.navigate(['/playlist', playlist.id]);
      }
      return playlist;
    } catch (e) {
      this.toast.show(errorMessage(e, 'Impossibile creare la playlist'), 'error');
      return null;
    }
  }

  async edit(playlist: Playlist): Promise<void> {
    const input = await this.dialog.open({ initial: { name: playlist.name, description: playlist.description } });
    if (!input) return;
    this.playlists.update(playlist.id, input).subscribe({
      next: () => this.toast.show('Playlist aggiornata', 'success'),
      error: (e: unknown) => this.toast.show(errorMessage(e, 'Impossibile aggiornare la playlist'), 'error'),
    });
  }

  async delete(playlist: Playlist): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Eliminare la playlist?',
      message: `“${playlist.name}” verrà eliminata. I brani resteranno nella tua libreria.`,
      confirmLabel: 'Elimina',
      danger: true,
    });
    if (!ok) return;
    this.playlists.delete(playlist.id).subscribe({
      next: () => {
        this.toast.show('Playlist eliminata', 'success');
        if (this.router.url === `/playlist/${playlist.id}`) void this.router.navigateByUrl('/');
      },
      error: (e: unknown) => this.toast.show(errorMessage(e, 'Impossibile eliminare la playlist'), 'error'),
    });
  }

  addSong(playlist: Playlist, song: Song): void {
    if (playlist.songIds.includes(song.id)) {
      this.toast.show(`“${song.title}” è già in “${playlist.name}”`, 'info');
      return;
    }
    this.playlists.addSong(playlist.id, song.id).subscribe({
      next: () => this.toast.show(`Aggiunto a “${playlist.name}”`, 'success'),
      error: (e: unknown) => this.toast.show(errorMessage(e, 'Impossibile aggiungere il brano'), 'error'),
    });
  }

  removeSong(playlist: Playlist, song: Song): void {
    this.playlists.removeSong(playlist.id, song.id).subscribe({
      next: () => this.toast.show(`Rimosso da “${playlist.name}”`, 'success'),
      error: (e: unknown) => this.toast.show(errorMessage(e, 'Impossibile rimuovere il brano'), 'error'),
    });
  }
}
