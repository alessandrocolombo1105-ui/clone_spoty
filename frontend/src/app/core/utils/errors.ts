import { HttpErrorResponse } from '@angular/common/http';

/** Estrae un messaggio leggibile da un errore HTTP (vero o simulato dal mock). */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Impossibile contattare il server. Riprova tra poco.';
    const body = error.error as { message?: unknown } | string | null;
    if (typeof body === 'string' && body.trim()) return body;
    if (body && typeof body === 'object' && typeof body.message === 'string') return body.message;
    if (error.status >= 500) return 'Errore del server. Riprova tra poco.';
  }
  return fallback;
}
