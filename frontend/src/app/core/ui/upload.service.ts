import { Injectable, signal } from '@angular/core';

/** Apre la finestra di caricamento da qualunque punto dell'app (bottoni, drag & drop). */
@Injectable({ providedIn: 'root' })
export class UploadService {
  readonly isOpen = signal(false);
  readonly pendingFiles = signal<File[]>([]);

  open(files: File[] = []): void {
    if (files.length) this.pendingFiles.set(files);
    this.isOpen.set(true);
  }

  close(): void {
    this.isOpen.set(false);
  }
}
