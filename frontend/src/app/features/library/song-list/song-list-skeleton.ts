import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-song-list-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (row of rows; track row) {
      <div class="row" [style.opacity]="1 - row * 0.13">
        <span class="skeleton cover"></span>
        <span class="lines">
          <span class="skeleton" [style.width.%]="40 + ((row * 17) % 30)"></span>
          <span class="skeleton short"></span>
        </span>
        <span class="skeleton album"></span>
      </div>
    }
  `,
  styles: `
    .row { display: flex; align-items: center; gap: 14px; height: 60px; padding: 0 12px 0 64px; }
    .cover { width: 42px; height: 42px; border-radius: 8px; flex-shrink: 0; }
    .lines { display: flex; flex-direction: column; gap: 8px; flex: 1; }
    .lines span { height: 12px; }
    .lines .short { width: 22%; height: 10px; }
    .album { width: 22%; height: 12px; }
    @media (max-width: 760px) { .row { padding-left: 6px; } .album { display: none; } }
  `,
})
export class SongListSkeleton {
  protected readonly rows = [0, 1, 2, 3, 4, 5];
}
