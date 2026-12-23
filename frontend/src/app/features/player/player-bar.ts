import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { LibraryService } from '../../core/library/library.service';
import { PlayerService } from '../../core/player/player.service';
import { LayoutService } from '../../core/ui/layout.service';
import { Cover } from '../../shared/cover/cover';
import { Icon } from '../../shared/icon/icon';
import { MagneticDirective } from '../../shared/interactions/tilt.directive';
import { SeekBar } from '../../shared/seek-bar/seek-bar';
import { Visualizer } from '../../shared/visualizer/visualizer';

@Component({
  selector: 'app-player-bar',
  imports: [Icon, Cover, SeekBar, Visualizer, MagneticDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './player-bar.html',
  styleUrl: './player-bar.scss',
  host: { '[class.has-song]': '!!player.current()', '[class.playing]': 'player.isPlaying()' },
})
export class PlayerBar {
  protected readonly player = inject(PlayerService);
  protected readonly layout = inject(LayoutService);
  private readonly library = inject(LibraryService);

  protected readonly liked = computed(() => {
    const song = this.player.current();
    return !!song && this.library.songs().some((s) => s.id === song.id && s.liked);
  });
  protected readonly volumePercent = computed(() => (this.player.muted() ? 0 : this.player.volume() * 100));
  protected readonly volumeIcon = computed(() => {
    const v = this.volumePercent();
    return v === 0 ? 'volume-x' : v < 50 ? 'volume-1' : 'volume-2';
  });
  protected readonly repeatLabel = computed(() =>
    ({ off: 'Ripeti: disattivato', all: 'Ripeti: tutti', one: 'Ripeti: brano' })[this.player.repeat()],
  );

  protected onVolume(event: Event): void {
    this.player.setVolume(Number((event.target as HTMLInputElement).value) / 100);
  }

  protected toggleLike(): void {
    const current = this.player.current();
    const song = current && this.library.songs().find((s) => s.id === current.id);
    if (song) this.library.toggleLike(song);
  }

  protected openNowPlaying(): void {
    if (this.player.current()) this.layout.nowPlayingOpen.set(true);
  }
}
