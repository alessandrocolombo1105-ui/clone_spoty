import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { LibraryService, filterSongs } from '../../core/library/library.service';
import { PlayerService } from '../../core/player/player.service';
import { PlaylistActions } from '../../core/playlists/playlist-actions.service';
import { PlaylistService } from '../../core/playlists/playlist.service';
import { LayoutService } from '../../core/ui/layout.service';
import { ThemeService } from '../../core/ui/theme.service';
import { UploadService } from '../../core/ui/upload.service';
import { Cover } from '../../shared/cover/cover';
import { Icon } from '../../shared/icon/icon';
import { IconName } from '../../shared/icon/icons';

interface PaletteItem {
  id: string;
  group: 'Brani' | 'Playlist' | 'Azioni';
  label: string;
  hint?: string;
  icon?: IconName;
  cover?: { src: string | null; seed: string };
  run: () => void;
}

/** Ricerca globale e comandi rapidi da tastiera (Ctrl/⌘ + K). */
@Component({
  selector: 'app-command-palette',
  imports: [Icon, Cover],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './command-palette.html',
  styleUrl: './command-palette.scss',
})
export class CommandPalette {
  protected readonly layout = inject(LayoutService);
  private readonly library = inject(LibraryService);
  private readonly player = inject(PlayerService);
  private readonly playlists = inject(PlaylistService);
  private readonly playlistActions = inject(PlaylistActions);
  private readonly upload = inject(UploadService);
  private readonly theme = inject(ThemeService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('input');

  protected readonly query = signal('');
  protected readonly active = signal(0);

  protected readonly items = computed<PaletteItem[]>(() => {
    const q = this.query().trim().toLowerCase();
    const all = this.library.songs();

    const songs: PaletteItem[] = filterSongs(all, q)
      .slice(0, q ? 7 : 4)
      .map((song) => ({
        id: `s${song.id}`,
        group: 'Brani',
        label: song.title,
        hint: song.artist,
        cover: { src: song.coverUrl, seed: song.title + song.artist },
        run: () => this.player.playQueue(all, all.indexOf(song)),
      }));

    const playlists: PaletteItem[] = this.playlists
      .playlists()
      .filter((p) => !q || p.name.toLowerCase().includes(q))
      .slice(0, 4)
      .map((p) => ({
        id: `p${p.id}`,
        group: 'Playlist',
        label: p.name,
        hint: 'Apri playlist',
        icon: 'list-music',
        run: () => void this.router.navigate(['/playlist', p.id]),
      }));

    const actions: PaletteItem[] = [
      { id: 'upload', group: 'Azioni', label: 'Carica brani', icon: 'upload', run: () => this.upload.open() },
      { id: 'new-pl', group: 'Azioni', label: 'Nuova playlist', icon: 'plus', run: () => void this.playlistActions.create() },
      {
        id: 'np',
        group: 'Azioni',
        label: 'Apri “In riproduzione”',
        icon: 'maximize',
        run: () => this.layout.nowPlayingOpen.set(true),
      },
      {
        id: 'view',
        group: 'Azioni',
        label: this.layout.view() === 'grid' ? 'Mostra come lista' : 'Mostra come griglia',
        icon: this.layout.view() === 'grid' ? 'list' : 'grid',
        run: () => this.layout.setView(this.layout.view() === 'grid' ? 'list' : 'grid'),
      },
      {
        id: 'theme',
        group: 'Azioni',
        label: this.theme.theme() === 'dark' ? 'Passa al tema chiaro' : 'Passa al tema scuro',
        icon: this.theme.theme() === 'dark' ? 'sun' : 'moon',
        run: () => this.theme.toggle(),
      },
      { id: 'liked', group: 'Azioni', label: 'Vai ai preferiti', icon: 'heart', run: () => void this.router.navigateByUrl('/liked') },
      { id: 'logout', group: 'Azioni', label: 'Esci', icon: 'logout', run: () => this.auth.logout() },
    ].filter((a) => (a.id !== 'np' || this.player.current()) && (!q || a.label.toLowerCase().includes(q))) as PaletteItem[];

    return [...songs, ...playlists, ...actions];
  });

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      const open = this.layout.paletteOpen();
      if (open && !el.open) {
        this.query.set('');
        this.active.set(0);
        el.showModal();
        setTimeout(() => this.input().nativeElement.focus());
      }
      if (!open && el.open) el.close();
    });
  }

  protected isFirstOfGroup(index: number): boolean {
    const items = this.items();
    return index === 0 || items[index - 1].group !== items[index].group;
  }

  protected onInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.active.set(0);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = this.items().length;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.active.update((i) => (count ? (i + 1) % count : 0));
      this.scrollActive();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.active.update((i) => (count ? (i - 1 + count) % count : 0));
      this.scrollActive();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const item = this.items()[this.active()];
      if (item) this.run(item);
    }
  }

  protected run(item: PaletteItem): void {
    this.close();
    item.run();
  }

  protected close(): void {
    this.layout.paletteOpen.set(false);
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  private scrollActive(): void {
    setTimeout(() =>
      this.dialog().nativeElement.querySelector('.item.active')?.scrollIntoView({ block: 'nearest' }),
    );
  }
}
