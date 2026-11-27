import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { ConfirmService } from '../../core/ui/confirm.service';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-confirm-dialog',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog class="dialog confirm" (close)="confirm.answer(false)" (click)="onBackdrop($event)">
      @if (confirm.request(); as req) {
        <div class="body">
          <span class="badge" [class.danger]="req.danger">
            <app-icon [name]="req.danger ? 'trash' : 'info'" [size]="20" />
          </span>
          <h2>{{ req.title }}</h2>
          <p>{{ req.message }}</p>
        </div>
        <footer class="dialog-footer">
          <button type="button" class="btn btn-ghost" (click)="confirm.answer(false)">
            {{ req.cancelLabel ?? 'Annulla' }}
          </button>
          <button
            type="button"
            class="btn"
            [class.btn-danger]="req.danger"
            [class.btn-primary]="!req.danger"
            (click)="confirm.answer(true)"
            autofocus
          >
            {{ req.confirmLabel ?? 'Conferma' }}
          </button>
        </footer>
      }
    </dialog>
  `,
  styles: `
    .confirm { width: min(420px, calc(100vw - 32px)); }
    .body { padding: 28px 28px 8px; }
    .badge {
      display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%;
      background: var(--accent-soft); color: var(--accent-text); margin-bottom: 16px;
    }
    .badge.danger { background: var(--danger-soft); color: var(--danger); }
    h2 { font-size: 18px; font-weight: 650; letter-spacing: -0.01em; }
    p { margin-top: 6px; color: var(--text-2); font-size: 14px; line-height: 1.55; }
  `,
})
export class ConfirmDialog {
  protected readonly confirm = inject(ConfirmService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    effect(() => {
      const el = this.dialog().nativeElement;
      const open = this.confirm.request() !== null;
      if (open && !el.open) el.showModal();
      if (!open && el.open) el.close();
    });
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.confirm.answer(false);
  }
}
