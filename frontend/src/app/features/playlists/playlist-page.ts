import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LibraryService, filterSongs } from '../../core/library/library.service';
import { Song } from '../../core/models';
import { PlayerService } from '../../core/player/player.service';
import { PlaylistActions } from '../../core/playlists/playlist-actions.service';
import { PlaylistService } from '../../core/playlists/playlist.service';
import { formatTotalDuration, songsLabel } from '../../core/utils/format';
import { Icon } from '../../shared/icon/icon';
import { MagneticDirective } from '../../shared/interactions/tilt.directive';
import { CoverStack } from '../library/cover-stack/cover-stack';
import { SongList } from '../library/song-list/song-list';
import { SongListSkeleton } from '../library/song-list/song-list-skeleton';

@Component({
  selector: 'app-playlist-page',
  imports: [Icon, RouterLink, SongList, SongListSkeleton, CoverStack, MagneticDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './playlist-page.html',
})
export class PlaylistPage {
  /** Parametro :id della rotta (withComponentInputBinding). */
  readonly id = input.required<string>();

  protected readonly library = inject(LibraryService);
  protected readonly playlists = inject(PlaylistService);
  protected readonly player = inject(PlayerService);
  protected readonly actions = inject(PlaylistActions);

  protected readonly playlist = computed(() => this.playlists.find(Number(this.id())) ?? null);

  /** Brani della playlist presi dalla libreria, nell'ordine della playlist. */
  protected readonly allSongs = computed<Song[]>(() => {
    const playlist = this.playlist();
    if (!playlist) return [];
    const byId = new Map(this.library.songs().map((s) => [s.id, s]));
    return playlist.songIds.map((id) => byId.get(id)).filter((s): s is Song => !!s);
  });

  protected readonly songs = computed(() => filterSongs(this.allSongs(), this.library.query()));
  protected readonly loading = computed(
    () => (!this.playlists.loaded() && !this.playlists.error()) || (this.library.loading() && !this.library.loaded()),
  );
  protected readonly countLabel = computed(() => songsLabel(this.allSongs().length));
  protected readonly durationLabel = computed(() =>
    formatTotalDuration(this.allSongs().reduce((sum, s) => sum + (s.durationSeconds ?? 0), 0)),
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
