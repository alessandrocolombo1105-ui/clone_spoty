import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FAVORITES_ENABLED } from '../../core/config';
import { LibraryService } from '../../core/library/library.service';
import { PlayerService } from '../../core/player/player.service';
import { formatDuration } from '../../core/utils/format';
import { Cover } from '../../shared/cover/cover';
import { Icon } from '../../shared/icon/icon';

@Component({
  selector: 'app-player-bar',
  imports: [Icon, Cover],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './player-bar.html',
  styleUrl: './player-bar.scss',
})
export class PlayerBar {
  protected readonly player = inject(PlayerService);
  private readonly library = inject(LibraryService);
  protected readonly format = formatDuration;
  protected readonly favoritesEnabled = FAVORITES_ENABLED;

  /** Valore mentre l'utente trascina la barra, così il tempo non "salta". */
  private readonly seeking = signal<number | null>(null);

  protected readonly position = computed(() => this.seeking() ?? this.player.currentTime());
  protected readonly progress = computed(() => {
    const d = this.player.duration();
    return d > 0 ? Math.min(100, (this.position() / d) * 100) : 0;
  });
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

  protected onSeekInput(event: Event): void {
    this.seeking.set(Number((event.target as HTMLInputElement).value));
  }

  protected onSeekCommit(event: Event): void {
    this.player.seek(Number((event.target as HTMLInputElement).value));
    this.seeking.set(null);
  }

  protected onVolume(event: Event): void {
    this.player.setVolume(Number((event.target as HTMLInputElement).value) / 100);
  }

  protected toggleLike(): void {
    const current = this.player.current();
    const song = current && this.library.songs().find((s) => s.id === current.id);
    if (song) this.library.toggleLike(song);
  }
}
