import { HttpErrorResponse } from '@angular/common/http';

/** Estrae un messaggio leggibile da un errore HTTP (vero o simulato dal mock). */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Impossibile contattare il server. Riprova tra poco.';
    // Il backend risponde { error: "..." }; accettiamo anche { message: "..." }.
    const body = error.error as { error?: unknown; message?: unknown } | string | null;
    if (typeof body === 'string' && body.trim() && !body.trim().startsWith('<')) return body;
    if (body && typeof body === 'object') {
      if (typeof body.error === 'string') return body.error;
      if (typeof body.message === 'string') return body.message;
    }
    if (error.status >= 500) return 'Errore del server. Riprova tra poco.';
  }
  return fallback;
}
