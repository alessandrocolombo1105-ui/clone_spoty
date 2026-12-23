import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { PlayerService } from '../../core/player/player.service';
import { formatDuration } from '../../core/utils/format';

/** Barra di avanzamento con tempi, condivisa tra player in basso e vista "In riproduzione". */
@Component({
  selector: 'app-seek-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.large]': 'large()' },
  template: `
    <span class="time mono">{{ format(active() ? position() : null) }}</span>
    <input
      type="range"
      class="range"
      min="0"
      [max]="player.duration() || 0"
      step="0.1"
      [value]="position()"
      [style.--p]="progress() + '%'"
      [disabled]="!active()"
      (input)="onInput($event)"
      (change)="onCommit($event)"
      aria-label="Posizione nel brano"
    />
    <span class="time mono">{{ format(active() ? player.duration() : null) }}</span>
  `,
  styles: `
    :host { display: flex; align-items: center; gap: 12px; width: 100%; }
    .time { min-width: 40px; font-size: 11.5px; color: var(--text-3); }
    .time:first-child { text-align: right; }
    :host(.large) .time { font-size: 13px; color: var(--text-2); }
    :host(.large) .range { --track: 6px; }
    :host(.large) .range:hover { --track: 8px; }
  `,
})
export class SeekBar {
  protected readonly player = inject(PlayerService);
  readonly large = input(false);
  protected readonly format = formatDuration;

  /** Valore mentre l'utente trascina, così il tempo non "salta". */
  private readonly seeking = signal<number | null>(null);

  protected readonly active = computed(() => !!this.player.current());
  protected readonly position = computed(() => this.seeking() ?? this.player.currentTime());
  protected readonly progress = computed(() => {
    const d = this.player.duration();
    return d > 0 ? Math.min(100, (this.position() / d) * 100) : 0;
  });

  protected onInput(event: Event): void {
    this.seeking.set(Number((event.target as HTMLInputElement).value));
  }

  protected onCommit(event: Event): void {
    this.player.seek(Number((event.target as HTMLInputElement).value));
    this.seeking.set(null);
  }
}
