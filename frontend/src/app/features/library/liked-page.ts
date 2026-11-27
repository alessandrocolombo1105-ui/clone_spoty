import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LibraryService, filterSongs } from '../../core/library/library.service';
import { PlayerService } from '../../core/player/player.service';
import { formatTotalDuration, songsLabel } from '../../core/utils/format';
import { LayoutService } from '../../core/ui/layout.service';
import { Icon } from '../../shared/icon/icon';
import { MagneticDirective } from '../../shared/interactions/tilt.directive';
import { CoverStack } from './cover-stack/cover-stack';
import { SongGrid } from './song-grid/song-grid';
import { SongList } from './song-list/song-list';
import { SongListSkeleton } from './song-list/song-list-skeleton';

@Component({
  selector: 'app-liked-page',
  imports: [Icon, RouterLink, SongList, SongGrid, SongListSkeleton, CoverStack, MagneticDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './liked-page.html',
})
export class LikedPage {
  protected readonly library = inject(LibraryService);
  protected readonly player = inject(PlayerService);
  protected readonly layout = inject(LayoutService);

  protected readonly songs = computed(() => filterSongs(this.library.liked(), this.library.query()));
  protected readonly countLabel = computed(() => songsLabel(this.library.liked().length));
  protected readonly durationLabel = computed(() =>
    formatTotalDuration(this.library.liked().reduce((sum, s) => sum + (s.durationSeconds ?? 0), 0)),
  );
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
