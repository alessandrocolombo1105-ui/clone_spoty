import { environment } from '../../environments/environment';

export const APP_NAME = 'Spoty';

/** Preferiti visibili solo quando il backend li supporta (vedi environment.ts). */
export const FAVORITES_ENABLED = environment.useMockApi || environment.features.favorites;

/** Dimensione massima di un singolo MP3 caricabile (uguale a MAX_FILE_SIZE_MB del backend). */
export const MAX_UPLOAD_MB = 20;

/** Stessa regola del CHECK `chk_email_format` sulla tabella `users`. */
export const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export const USERNAME_PATTERN = /^[A-Za-z0-9_.]+$/;

export const GENRES = [
  'Acustico',
  'Classica',
  'Elettronica',
  'Hip-Hop',
  'Indie',
  'Jazz',
  'Lo-Fi',
  'Metal',
  'Pop',
  'R&B',
  'Rock',
  'Synthwave',
];
