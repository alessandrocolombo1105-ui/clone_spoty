import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { APP_NAME } from '../../core/config';
import { LibraryService } from '../../core/library/library.service';
import { Playlist } from '../../core/models';
import { PlayerService } from '../../core/player/player.service';
import { PlaylistActions } from '../../core/playlists/playlist-actions.service';
import { PlaylistService } from '../../core/playlists/playlist.service';
import { UploadService } from '../../core/ui/upload.service';
import { formatBytes, initials } from '../../core/utils/format';
import { ConfirmDialog } from '../../shared/confirm-dialog/confirm-dialog';
import { Icon } from '../../shared/icon/icon';
import { PlaylistDialog } from '../../shared/playlist-dialog/playlist-dialog';
import { ThemeToggle } from '../../shared/theme-toggle/theme-toggle';
import { PlayerBar } from '../player/player-bar';
import { UploadDialog } from '../upload/upload-dialog';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName);
}

/** Struttura dell'area riservata: sidebar, barra in alto, contenuto e player in basso. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, ThemeToggle, PlayerBar, UploadDialog, ConfirmDialog, PlaylistDialog],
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

  /** Id dei brani in libreria: i conteggi delle playlist ignorano i brani eliminati. */
  private readonly libraryIds = computed(() => new Set(this.library.songs().map((s) => s.id)));

  protected readonly appName = APP_NAME;
  protected readonly formatBytes = formatBytes;
  protected readonly menuOpen = signal(false);
  protected readonly dragging = signal(false);
  protected readonly userInitials = computed(() => initials(this.auth.user()?.username ?? ''));

  private readonly menu = viewChild<ElementRef<HTMLElement>>('menu');
  private dragDepth = 0;

  ngOnInit(): void {
    this.library.load();
    this.playlists.load();
  }

  protected playlistCount(playlist: Playlist): number {
    const ids = this.libraryIds();
    return playlist.songIds.filter((id) => ids.has(id)).length;
  }

  protected onSearch(event: Event): void {
    this.library.query.set((event.target as HTMLInputElement).value);
  }

  protected logout(): void {
    this.menuOpen.set(false);
    this.auth.logout();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') this.menuOpen.set(false);
    // Barra spaziatrice = play/pausa, tranne quando si sta scrivendo.
    if (event.code === 'Space' && !isTypingTarget(event.target) && !this.upload.isOpen()) {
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
