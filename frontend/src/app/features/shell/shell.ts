import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { APP_NAME, MAX_UPLOAD_MB } from '../../core/config';
import { LibraryService } from '../../core/library/library.service';
import { Playlist } from '../../core/models';
import { PlayerService } from '../../core/player/player.service';
import { PlaylistActions } from '../../core/playlists/playlist-actions.service';
import { PlaylistService } from '../../core/playlists/playlist.service';
import { LayoutService } from '../../core/ui/layout.service';
import { PortalService } from '../../core/ui/portal.service';
import { UploadService } from '../../core/ui/upload.service';
import { formatBytes, initials } from '../../core/utils/format';
import { AmbientBackground } from '../../shared/ambient-background/ambient-background';
import { ConfirmDialog } from '../../shared/confirm-dialog/confirm-dialog';
import { Icon } from '../../shared/icon/icon';
import { Liquid } from '../../shared/liquid/liquid';
import { PlaylistDialog } from '../../shared/playlist-dialog/playlist-dialog';
import { ThemeToggle } from '../../shared/theme-toggle/theme-toggle';
import { CommandPalette } from '../command-palette/command-palette';
import { NowPlaying } from '../now-playing/now-playing';
import { PlayerBar } from '../player/player-bar';
import { UploadDialog } from '../upload/upload-dialog';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName);
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

/** Struttura dell'area riservata: sfondo vivo, sidebar, contenuto, player e overlay. */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    Icon,
    ThemeToggle,
    PlayerBar,
    UploadDialog,
    ConfirmDialog,
    PlaylistDialog,
    AmbientBackground,
    NowPlaying,
    CommandPalette,
    Liquid,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  host: {
    '(document:keydown)': 'onKeydown($event)',
    '(document:click)': 'onDocumentClick($event)',
  },
})
export class Shell implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly library = inject(LibraryService);
  protected readonly player = inject(PlayerService);
  protected readonly upload = inject(UploadService);
  protected readonly playlists = inject(PlaylistService);
  protected readonly playlistActions = inject(PlaylistActions);
  protected readonly layout = inject(LayoutService);
  private readonly portal = inject(PortalService);

  /** Id dei brani in libreria: i conteggi delle playlist ignorano i brani eliminati. */
  private readonly libraryIds = computed(() => new Set(this.library.songs().map((s) => s.id)));

  protected readonly appName = APP_NAME;
  protected readonly shortcut = isMac ? '⌘' : 'Ctrl';
  protected readonly formatBytes = formatBytes;
  protected readonly menuOpen = signal(false);
  protected readonly dragging = signal(false);
  protected readonly userInitials = computed(() => initials(this.auth.user()?.username ?? ''));
  /** Riempimento della barra "spazio usato": indicativo, rispetto a 50 brani da MAX_UPLOAD_MB. */
  protected readonly storagePercent = computed(() =>
    Math.min(100, (this.library.totalBytes() / (MAX_UPLOAD_MB * 50 * 1024 * 1024)) * 100),
  );

  private readonly menu = viewChild<ElementRef<HTMLElement>>('menu');
  private readonly liquidWrap = viewChild<ElementRef<HTMLElement>>('liquidWrap');
  private dragDepth = 0;

  ngOnInit(): void {
    this.library.load();
    this.playlists.load();
  }

  protected playlistCount(playlist: Playlist): number {
    const ids = this.libraryIds();
    return playlist.songIds.filter((id) => ids.has(id)).length;
  }

  /** Parallasse: lo sfondo liquido scorre più lentamente del contenuto e sfuma. */
  protected onContentScroll(event: Event): void {
    const top = (event.target as HTMLElement).scrollTop;
    this.liquidWrap()?.nativeElement.style.setProperty('--scroll', String(Math.min(top, 1200)));
  }

  protected onSearch(event: Event): void {
    this.library.query.set((event.target as HTMLInputElement).value);
  }

  protected logout(event: MouseEvent): void {
    this.menuOpen.set(false);
    void this.portal.play(
      { title: 'A presto', subtitle: 'la musica resta qui ad aspettarti', origin: event.currentTarget as Element },
      () => this.auth.logout(),
    );
  }

  protected onKeydown(event: KeyboardEvent): void {
    // Ctrl/⌘ + K: palette dei comandi, ovunque
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      this.layout.paletteOpen.update((open) => !open);
      return;
    }
    if (this.upload.isOpen() || this.layout.paletteOpen()) return;

    if (event.key === 'Escape') {
      this.menuOpen.set(false);
      this.layout.nowPlayingOpen.set(false);
    }
    if (isTypingTarget(event.target)) return;
    if (event.key === '/') {
      event.preventDefault();
      this.layout.paletteOpen.set(true);
    }
    // Barra spaziatrice = play/pausa
    if (event.code === 'Space') {
      event.preventDefault();
      this.player.toggle();
    }
  }

  protected onDocumentClick(event: MouseEvent): void {
    if (this.menuOpen() && !this.menu()?.nativeElement.contains(event.target as Node)) {
      this.menuOpen.set(false);
    }
  }

  // Trascinando degli MP3 in qualunque punto si apre direttamente il caricamento.
  protected onDragEnter(event: DragEvent): void {
    if (!hasFiles(event)) return;
    event.preventDefault();
    this.dragDepth++;
    this.dragging.set(true);
  }

  protected onDragOver(event: DragEvent): void {
    if (hasFiles(event)) event.preventDefault();
  }

  protected onDragLeave(): void {
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (!this.dragDepth) this.dragging.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragDepth = 0;
    this.dragging.set(false);
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length) this.upload.open(files);
  }
}

function hasFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}
