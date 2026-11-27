import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FAVORITES_ENABLED } from '../../../core/config';
import { LibraryService } from '../../../core/library/library.service';
import { Song } from '../../../core/models';
import { PlayerService } from '../../../core/player/player.service';
import { ConfirmService } from '../../../core/ui/confirm.service';
import { ToastService } from '../../../core/ui/toast.service';
import { errorMessage } from '../../../core/utils/errors';
import { formatDuration } from '../../../core/utils/format';
import { Cover } from '../../../shared/cover/cover';
import { Icon } from '../../../shared/icon/icon';

@Component({
  selector: 'app-song-list',
  imports: [DatePipe, Icon, Cover],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './song-list.html',
  styleUrl: './song-list.scss',
})
export class SongList {
  readonly songs = input.required<Song[]>();

  protected readonly player = inject(PlayerService);
  protected readonly library = inject(LibraryService);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);
  protected readonly format = formatDuration;
  protected readonly favoritesEnabled = FAVORITES_ENABLED;

  protected isCurrent(song: Song): boolean {
    return this.player.current()?.id === song.id;
  }

  protected play(index: number): void {
    const song = this.songs()[index];
    if (this.isCurrent(song)) this.player.toggle();
    else this.player.playQueue(this.songs(), index);
  }

  protected async remove(song: Song): Promise<void> {
    const ok = await this.confirm.ask({
      title: 'Eliminare il brano?',
      message: `“${song.title}” di ${song.artist} verrà rimosso definitivamente dalla tua libreria.`,
      confirmLabel: 'Elimina',
      danger: true,
    });
    if (!ok) return;
    this.library.remove(song).subscribe({
      next: () => this.toast.show('Brano eliminato', 'success'),
      error: (e: unknown) => this.toast.show(errorMessage(e, 'Impossibile eliminare il brano'), 'error'),
    });
  }
}
