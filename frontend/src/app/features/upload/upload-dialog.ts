import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { SongsApi } from '../../core/api/apis';
import { GENRES, MAX_UPLOAD_MB } from '../../core/config';
import { LibraryService } from '../../core/library/library.service';
import { Song, SongUpload } from '../../core/models';
import { ToastService } from '../../core/ui/toast.service';
import { UploadService } from '../../core/ui/upload.service';
import { readSongMetadata, validateMp3 } from '../../core/utils/audio-metadata';
import { errorMessage } from '../../core/utils/errors';
import { formatBytes, formatDuration } from '../../core/utils/format';
import { Cover } from '../../shared/cover/cover';
import { Icon } from '../../shared/icon/icon';

type ItemStatus = 'reading' | 'ready' | 'uploading' | 'done' | 'error';
type EditableField = 'title' | 'artist' | 'album' | 'genre';

interface UploadItem {
  key: number;
  file: File;
  title: string;
  artist: string;
  album: string;
  genre: string;
  durationSeconds: number | null;
  cover: Blob | null;
  coverPreview: string | null;
  status: ItemStatus;
  progress: number;
  error: string | null;
}

let nextKey = 1;

@Component({
  selector: 'app-upload-dialog',
  imports: [Icon, Cover],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './upload-dialog.html',
  styleUrl: './upload-dialog.scss',
})
export class UploadDialog {
  protected readonly upload = inject(UploadService);
  private readonly api = inject(SongsApi);
  private readonly library = inject(LibraryService);
  private readonly toast = inject(ToastService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly genres = GENRES;
  protected readonly maxMb = MAX_UPLOAD_MB;
  protected readonly formatBytes = formatBytes;
  protected readonly formatDuration = formatDuration;

  protected readonly items = signal<UploadItem[]>([]);
  protected readonly rejected = signal<string[]>([]);
  protected readonly dragOver = signal(false);
  protected readonly uploading = signal(false);

  protected readonly pendingCount = computed(
    () => this.items().filter((i) => i.status === 'ready' || i.status === 'error').length,
  );
  protected readonly reading = computed(() => this.items().some((i) => i.status === 'reading'));
  protected readonly canUpload = computed(() => !this.uploading() && !this.reading() && this.pendingCount() > 0);
  protected readonly allDone = computed(() => this.items().length > 0 && this.items().every((i) => i.status === 'done'));

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      const open = this.upload.isOpen();
      if (open && !el.open) el.showModal();
      if (!open && el.open) el.close();
    });

    // File arrivati da un drag & drop fuori dalla finestra.
    effect(() => {
      const files = this.upload.pendingFiles();
      if (!files.length) return;
      untracked(() => {
        this.addFiles(files);
        this.upload.pendingFiles.set([]);
      });
    });
  }

  protected locked(item: UploadItem): boolean {
    return item.status === 'uploading' || item.status === 'done';
  }

  protected onFileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.addFiles(Array.from(input.files ?? []));
    input.value = '';
  }

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(true);
  }

  protected onDragLeave(event: DragEvent): void {
    const next = event.relatedTarget as Node | null;
    if (!next || !this.dialog().nativeElement.contains(next)) this.dragOver.set(false);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    this.addFiles(Array.from(event.dataTransfer?.files ?? []));
  }

  protected setField(key: number, field: EditableField, event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.patch(key, { [field]: value, ...(this.find(key)?.status === 'error' ? { status: 'ready', error: null } : {}) });
  }

  protected removeItem(item: UploadItem): void {
    if (item.coverPreview) URL.revokeObjectURL(item.coverPreview);
    this.items.update((list) => list.filter((i) => i.key !== item.key));
  }

  protected async uploadAll(): Promise<void> {
    if (!this.canUpload()) return;
    this.uploading.set(true);
    let uploaded = 0;

    const queue = this.items().filter((i) => i.status === 'ready' || i.status === 'error');
    for (const { key } of queue) {
      const item = this.find(key);
      if (!item) continue;
      const title = item.title.trim();
      const artist = item.artist.trim();
      if (!title || !artist) {
        this.patch(key, { status: 'error', error: 'Titolo e artista sono obbligatori' });
        continue;
      }

      this.patch(key, { status: 'uploading', progress: 0, error: null });
      try {
        const song = await this.send(key, {
          file: item.file,
          title,
          artist,
          album: item.album.trim() || null,
          genre: item.genre.trim() || null,
          durationSeconds: item.durationSeconds,
          cover: item.cover,
        });
        this.library.add(song);
        this.patch(key, { status: 'done', progress: 100 });
        uploaded++;
      } catch (e) {
        this.patch(key, { status: 'error', error: errorMessage(e, 'Caricamento non riuscito') });
      }
    }

    this.uploading.set(false);
    if (uploaded) {
      this.toast.show(
        uploaded === 1 ? 'Brano aggiunto alla tua libreria' : `${uploaded} brani aggiunti alla tua libreria`,
        'success',
      );
    }
    if (this.allDone()) setTimeout(() => this.close(), 650);
  }

  protected close(): void {
    if (this.uploading()) return;
    for (const item of this.items()) if (item.coverPreview) URL.revokeObjectURL(item.coverPreview);
    this.items.set([]);
    this.rejected.set([]);
    this.dragOver.set(false);
    this.upload.close();
  }

  /** Esc: chiude (ma non durante un caricamento). */
  protected onCancel(event: Event): void {
    event.preventDefault();
    this.close();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }

  private addFiles(files: File[]): void {
    const errors: string[] = [];
    for (const file of files) {
      const problem = validateMp3(file);
      if (problem) {
        errors.push(`${file.name}: ${problem}`);
        continue;
      }
      const duplicate = this.items().some(
        (i) => i.file.name === file.name && i.file.size === file.size && i.status !== 'done',
      );
      if (duplicate) continue;

      const item: UploadItem = {
        key: nextKey++,
        file,
        title: '',
        artist: '',
        album: '',
        genre: '',
        durationSeconds: null,
        cover: null,
        coverPreview: null,
        status: 'reading',
        progress: 0,
        error: null,
      };
      this.items.update((list) => [...list, item]);

      void readSongMetadata(file).then((meta) => {
        if (!this.find(item.key)) return;
        this.patch(item.key, {
          ...meta,
          coverPreview: meta.cover ? URL.createObjectURL(meta.cover) : null,
          status: 'ready',
        });
      });
    }
    this.rejected.set(errors);
  }

  private send(key: number, data: SongUpload): Promise<Song> {
    return new Promise((resolve, reject) => {
      let song: Song | null = null;
      this.api.upload(data).subscribe({
        next: (event) => {
          if (event.type === 'progress') this.patch(key, { progress: event.progress });
          else song = event.song;
        },
        error: reject,
        complete: () => (song ? resolve(song) : reject(new Error('Risposta non valida dal server'))),
      });
    });
  }

  private find(key: number): UploadItem | undefined {
    return this.items().find((i) => i.key === key);
  }

  private patch(key: number, changes: Partial<UploadItem>): void {
    this.items.update((list) => list.map((i) => (i.key === key ? { ...i, ...changes } : i)));
  }
}
