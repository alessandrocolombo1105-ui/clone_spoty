import { Injectable } from '@angular/core';
import { AuthSession, User } from '../models';

const TOKEN_KEY = 'cs.token';
const USER_KEY = 'cs.user';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Persiste token e utente così, riaprendo il browser, la sessione resta attiva. */
@Injectable({ providedIn: 'root' })
export class TokenStorage {
  get token(): string | null {
    return read(TOKEN_KEY);
  }

  get user(): User | null {
    const raw = read(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  }

  save(session: AuthSession): void {
    try {
      localStorage.setItem(TOKEN_KEY, session.token);
      localStorage.setItem(USER_KEY, JSON.stringify(session.user));
    } catch {
      /* storage non disponibile (es. navigazione privata): la sessione dura solo questa scheda */
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      /* ignore */
    }
  }
}
