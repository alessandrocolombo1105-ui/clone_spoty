import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { LibraryService } from '../../../core/library/library.service';
import { Song } from '../../../core/models';
import { PlayerService } from '../../../core/player/player.service';
import { Cover } from '../../../shared/cover/cover';
import { Icon } from '../../../shared/icon/icon';
import { TiltDirective } from '../../../shared/interactions/tilt.directive';

/** Vista a griglia: copertine grandi con inclinazione 3D e riflesso che segue il mouse. */
@Component({
  selector: 'app-song-grid',
  imports: [Icon, Cover, TiltDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './song-grid.html',
  styleUrl: './song-grid.scss',
})
export class SongGrid {
  readonly songs = input.required<Song[]>();

  protected readonly player = inject(PlayerService);
  protected readonly library = inject(LibraryService);

  protected isCurrent(song: Song): boolean {
    return this.player.current()?.id === song.id;
  }

  protected play(index: number): void {
    const song = this.songs()[index];
    if (this.isCurrent(song)) this.player.toggle();
    else this.player.playQueue(this.songs(), index);
  }
}
