import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { LibraryService, filterSongs } from '../../core/library/library.service';
import { PlayerService } from '../../core/player/player.service';
import { UploadService } from '../../core/ui/upload.service';
import { formatTotalDuration, initials, songsLabel } from '../../core/utils/format';
import { Icon } from '../../shared/icon/icon';
import { SongList } from './song-list/song-list';
import { SongListSkeleton } from './song-list/song-list-skeleton';

@Component({
  selector: 'app-library-page',
  imports: [Icon, SongList, SongListSkeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './library-page.html',
})
export class LibraryPage {
  protected readonly library = inject(LibraryService);
  protected readonly player = inject(PlayerService);
  protected readonly upload = inject(UploadService);
  protected readonly auth = inject(AuthService);

  protected readonly songs = computed(() => filterSongs(this.library.songs(), this.library.query()));
  protected readonly countLabel = computed(() => songsLabel(this.library.songs().length));
  protected readonly durationLabel = computed(() =>
    formatTotalDuration(this.library.songs().reduce((sum, s) => sum + (s.durationSeconds ?? 0), 0)),
  );
  protected readonly userInitials = computed(() => initials(this.auth.user()?.username ?? ''));

  /** Il bottone grande diventa "pausa" se sta suonando un brano di questa lista. */
  protected readonly playingHere = computed(() => {
    const current = this.player.current();
    return this.player.isPlaying() && !!current && this.songs().some((s) => s.id === current.id);
  });

  protected playAll(): void {
    if (this.playingHere()) this.player.toggle();
    else this.player.playQueue(this.songs(), 0);
  }

  protected shuffle(): void {
    this.player.playShuffled(this.songs());
  }
}
