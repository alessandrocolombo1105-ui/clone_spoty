import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, signal, viewChild } from '@angular/core';
import { PlaylistDialogService } from '../../core/ui/playlist-dialog.service';
import { Icon } from '../icon/icon';

/** Finestra "Nuova playlist" / "Modifica playlist" (nome + descrizione). */
@Component({
  selector: 'app-playlist-dialog',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      class="dialog playlist-dialog"
      aria-labelledby="playlist-dialog-title"
      (close)="dialogs.answer(null)"
      (click)="onBackdrop($event)"
    >
      @if (dialogs.request(); as req) {
        <form (submit)="submit($event)">
          <div class="body">
            <span class="badge"><app-icon [name]="req.initial ? 'pencil' : 'list-music'" [size]="20" /></span>
            <h2 id="playlist-dialog-title">{{ req.initial ? 'Modifica playlist' : 'Nuova playlist' }}</h2>

            <div class="field">
              <label for="playlist-name">Nome</label>
              <input
                #nameInput
                id="playlist-name"
                class="input"
                [class.invalid]="touched() && !name().trim()"
                maxlength="100"
                placeholder="La mia playlist"
                [value]="name()"
                (input)="name.set(value($event))"
                autocomplete="off"
              />
              @if (touched() && !name().trim()) {
                <span class="field-error"><app-icon name="alert" [size]="14" /> Inserisci un nome</span>
              }
            </div>

            <div class="field">
              <label for="playlist-description">Descrizione <span class="optional">(facoltativa)</span></label>
              <textarea
                id="playlist-description"
                class="input textarea"
                maxlength="300"
                rows="3"
                placeholder="Di cosa parla questa playlist?"
                [value]="description()"
                (input)="description.set(value($event))"
              ></textarea>
            </div>
          </div>

          <footer class="dialog-footer">
            <button type="button" class="btn btn-ghost" (click)="dialogs.answer(null)">Annulla</button>
            <button type="submit" class="btn btn-primary">{{ req.initial ? 'Salva' : 'Crea' }}</button>
          </footer>
        </form>
      }
    </dialog>
  `,
  styles: `
    .playlist-dialog { width: min(440px, calc(100vw - 32px)); }
    .body { display: flex; flex-direction: column; gap: 16px; padding: 28px 28px 8px; }
    .badge {
      display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%;
      background: var(--accent-soft); color: var(--accent-text);
    }
    h2 { margin-top: -4px; font-size: 18px; font-weight: 650; letter-spacing: -0.01em; }
    .optional { font-weight: 500; color: var(--text-3); }
    .textarea { height: auto; padding: 10px 14px; resize: vertical; font-family: inherit; line-height: 1.45; }
  `,
})
export class PlaylistDialog {
  protected readonly dialogs = inject(PlaylistDialogService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');

  protected readonly name = signal('');
  protected readonly description = signal('');
  protected readonly touched = signal(false);

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      const request = this.dialogs.request();
      if (request && !el.open) {
        this.name.set(request.initial?.name ?? '');
        this.description.set(request.initial?.description ?? '');
        this.touched.set(false);
        el.showModal();
        setTimeout(() => this.nameInput()?.nativeElement.select());
      }
      if (!request && el.open) el.close();
    });
  }

  protected value(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }

  protected submit(event: Event): void {
    event.preventDefault();
    this.touched.set(true);
    const name = this.name().trim();
    if (!name) return;
    this.dialogs.answer({ name, description: this.description().trim() || null });
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.dialogs.answer(null);
  }
}
