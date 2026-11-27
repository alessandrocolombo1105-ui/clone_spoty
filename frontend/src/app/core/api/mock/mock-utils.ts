import { HttpErrorResponse } from '@angular/common/http';

/** Simula la latenza di rete, così loader e stati intermedi si vedono anche col mock. */
export function delay(ms = 400): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Gli errori del mock hanno la stessa forma di quelli HTTP veri. */
export function httpError(status: number, message: string): HttpErrorResponse {
  return new HttpErrorResponse({ status, statusText: message, error: { message } });
}

export function createMockToken(userId: number): string {
  return `mock.${userId}.${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function userIdFromMockToken(token: string | null): number | null {
  const match = token?.match(/^mock\.(\d+)\./);
  return match ? Number(match[1]) : null;
}

/**
 * Hash della password per il SOLO mock locale (il backend vero userà bcrypt).
 * crypto.subtle esiste solo in contesti sicuri (https o localhost): altrimenti fallback semplice.
 */
export async function hashPassword(password: string): Promise<string> {
  const input = `clone-spoty:${password}`;
  if (globalThis.crypto?.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 5381;
  for (let i = 0; i < input.length; i++) h = (h * 33) ^ input.charCodeAt(i);
  return `djb2-${(h >>> 0).toString(16)}`;
}
