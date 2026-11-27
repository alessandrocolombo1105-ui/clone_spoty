import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, inject, input, signal, viewChild } from '@angular/core';
import { LibraryService } from '../../../core/library/library.service';
import { Playlist, Song } from '../../../core/models';
import { PlayerService } from '../../../core/player/player.service';
import { PlaylistActions } from '../../../core/playlists/playlist-actions.service';
import { PlaylistService } from '../../../core/playlists/playlist.service';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { errorMessage } from '../../../core/utils/errors';
import { formatDuration } from '../../../core/utils/format';
import { Cover } from '../../../shared/cover/cover';
import { Icon } from '../../../shared/icon/icon';

interface MenuState {
  song: Song;
  top: number;
  right: number;
  openUp: boolean;
}

const MENU_SPACE = 300;

@Component({
  selector: 'app-song-list',
  imports: [DatePipe, Icon, Cover],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './song-list.html',
  styleUrl: './song-list.scss',
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'closeMenu()',
    '(window:resize)': 'closeMenu()',
  },
})
export class SongList {
  readonly songs = input.required<Song[]>();
  /** Se impostata, la lista è dentro questa playlist: il secondo bottone rimuove dalla playlist. */
  readonly playlist = input<Playlist | null>(null);

  protected readonly player = inject(PlayerService);
  protected readonly library = inject(LibraryService);
  protected readonly playlists = inject(PlaylistService);
  private readonly actions = inject(PlaylistActions);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  protected readonly format = formatDuration;

  protected readonly menu = signal<MenuState | null>(null);
  private readonly menuEl = viewChild<ElementRef<HTMLElement>>('menuEl');

  /** Le altre playlist (non quella che si sta guardando). */
  protected readonly targets = computed(() => {
    const current = this.playlist()?.id;
    return this.playlists.playlists().filter((p) => p.id !== current);
  });

  constructor() {
    // Lo scroll avviene nel contenitore della pagina, non nel document: ascolto in fase di capture
    const onScroll = () => this.closeMenu();
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    inject(DestroyRef).onDestroy(() => document.removeEventListener('scroll', onScroll, { capture: true }));
  }

  protected isCurrent(song: Song): boolean {
    return this.player.current()?.id === song.id;
  }

  protected play(index: number): void {
    const song = this.songs()[index];
    if (this.isCurrent(song)) this.player.toggle();
    else this.player.playQueue(this.songs(), index);
  }

  protected toggleMenu(song: Song, event: MouseEvent): void {
    event.stopPropagation();
    if (this.menu()?.song.id === song.id) {
      this.closeMenu();
      return;
    }
    // Menu in posizione fissa: non viene tagliato dallo scroll della pagina
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const openUp = window.innerHeight - rect.bottom < MENU_SPACE && rect.top > MENU_SPACE;
    this.menu.set({
      song,
      top: openUp ? rect.top - 6 : rect.bottom + 6,
      right: window.innerWidth - rect.right,
      openUp,
    });
  }

  protected closeMenu(): void {
    if (this.menu()) this.menu.set(null);
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.menu() && !this.menuEl()?.nativeElement.contains(event.target as Node)) this.closeMenu();
  }

  protected addTo(playlist: Playlist, song: Song): void {
    this.closeMenu();
    this.actions.addSong(playlist, song);
  }

  protected createWith(song: Song): void {
    this.closeMenu();
    void this.actions.create(song);
  }

  protected removeFromPlaylist(song: Song): void {
    const playlist = this.playlist();
    if (playlist) this.actions.removeSong(playlist, song);
  }

  protected async remove(song: Song): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Eliminare il brano?',
      message: `“${song.title}” di ${song.artist} verrà rimosso definitivamente dalla tua libreria.`,
      confirmLabel: 'Elimina',
      danger: true,
    });
    if (!ok) return;
    this.library.remove(song).subscribe({
      next: () => this.toast.show('Brano eliminato', 'success'),
      error: (e: unknown) => this.toast.show(errorMessage(e, 'Impossibile eliminare il brano'), 'error'),
    });
  }
}
