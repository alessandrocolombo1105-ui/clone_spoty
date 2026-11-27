import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../core/ui/toast.service';
import { Icon } from '../icon/icon';

@Component({
  selector: 'app-toasts',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack" aria-live="polite">
      @for (toast of toasts.toasts(); track toast.id) {
        <div class="toast" [class]="'toast ' + toast.kind" role="status">
          <app-icon [name]="toast.kind === 'success' ? 'check-circle' : toast.kind === 'error' ? 'alert' : 'info'" [size]="18" />
          <span class="msg">{{ toast.message }}</span>
          <button type="button" class="close" (click)="toasts.dismiss(toast.id)" aria-label="Chiudi notifica">
            <app-icon name="x" [size]="14" />
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .stack {
      position: fixed; z-index: 1000; right: 20px; bottom: calc(var(--player-h) + 16px);
      display: flex; flex-direction: column; gap: 8px; align-items: flex-end; pointer-events: none;
    }
    .toast {
      pointer-events: auto; display: flex; align-items: center; gap: 10px;
      max-width: min(380px, calc(100vw - 40px)); padding: 11px 12px 11px 14px;
      background: var(--text); color: var(--bg); border-radius: var(--radius);
      box-shadow: var(--shadow-lg); font-size: 14px; font-weight: 500;
      animation: toast-in 0.35s var(--ease);
    }
    .success app-icon:first-child { color: #4ade80; }
    .error app-icon:first-child { color: #f87171; }
    .msg { flex: 1; }
    .close { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 6px; opacity: 0.6; }
    .close:hover { opacity: 1; background: color-mix(in srgb, var(--bg) 14%, transparent); }
    @keyframes toast-in { from { opacity: 0; transform: translateY(10px) scale(0.97); } }
  `,
})
export class Toasts {
  protected readonly toasts = inject(ToastService);
}
