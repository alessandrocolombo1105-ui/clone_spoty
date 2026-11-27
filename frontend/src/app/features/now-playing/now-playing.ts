import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { LibraryService } from '../../core/library/library.service';
import { PlayerService } from '../../core/player/player.service';
import { LayoutService } from '../../core/ui/layout.service';
import { formatDuration } from '../../core/utils/format';
import { Cover } from '../../shared/cover/cover';
import { Icon } from '../../shared/icon/icon';
import { MagneticDirective, TiltDirective } from '../../shared/interactions/tilt.directive';
import { Liquid } from '../../shared/liquid/liquid';
import { SeekBar } from '../../shared/seek-bar/seek-bar';
import { Visualizer } from '../../shared/visualizer/visualizer';

/**
 * Vista immersiva a schermo intero: copertina in 3D da cui esce un vinile che gira,
 * anello dello spettro audio intorno, titolo gigante e lista "A seguire".
 */
@Component({
  selector: 'app-now-playing',
  imports: [Icon, Cover, SeekBar, Visualizer, TiltDirective, MagneticDirective, Liquid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './now-playing.html',
  styleUrl: './now-playing.scss',
})
export class NowPlaying {
  protected readonly player = inject(PlayerService);
  protected readonly layout = inject(LayoutService);
  private readonly library = inject(LibraryService);
  protected readonly format = formatDuration;

  protected readonly song = this.player.current;
  protected readonly liked = computed(() => {
    const song = this.song();
    return !!song && this.library.songs().some((s) => s.id === song.id && s.liked);
  });
  protected readonly upcoming = computed(() => {
    const queue = this.player.queue();
    const start = this.player.index() + 1;
    return queue.slice(start, start + 5).map((song, i) => ({ song, index: start + i }));
  });
  protected readonly volumePercent = computed(() => (this.player.muted() ? 0 : this.player.volume() * 100));
  protected readonly repeatLabel = computed(() =>
    ({ off: 'Ripeti: disattivato', all: 'Ripeti: tutti', one: 'Ripeti: brano' })[this.player.repeat()],
  );

  constructor() {
    // Se la coda si svuota (es. brano eliminato) la vista si chiude da sola
    effect(() => {
      if (!this.song() && this.layout.nowPlayingOpen()) this.layout.nowPlayingOpen.set(false);
    });
  }

  protected close(): void {
    this.layout.nowPlayingOpen.set(false);
  }

  protected toggleLike(): void {
    const current = this.song();
    const song = current && this.library.songs().find((s) => s.id === current.id);
    if (song) this.library.toggleLike(song);
  }

  protected onVolume(event: Event): void {
    this.player.setVolume(Number((event.target as HTMLInputElement).value) / 100);
  }
}
