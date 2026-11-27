/** Specchio della tabella `users` (senza password_hash, che non lascia mai il backend). */
export interface User {
  id: number;
  username: string;
  email: string;
  avatarUrl: string | null;
  createdAt: string;
}

export interface AuthSession {
  token: string;
  user: User;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

/** Specchio della tabella `songs`, più `liked` (derivato da `favorites`). */
export interface Song {
  id: number;
  title: string;
  artist: string;
  album: string | null;
  genre: string | null;
  durationSeconds: number | null;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  coverUrl: string | null;
  uploadedBy: number;
  playCount: number;
  liked: boolean;
  createdAt: string;
}

/**
 * Specchio della tabella `playlists`. I brani sono solo id (ordinati per `position`):
 * i dati completi si prendono dalla libreria, così preferiti ed eliminazioni restano allineati.
 */
export interface Playlist {
  id: number;
  name: string;
  description: string | null;
  songIds: number[];
  createdAt: string;
}

export interface PlaylistInput {
  name: string;
  description: string | null;
}

export interface SongUpload {
  file: File;
  title: string;
  artist: string;
  album: string | null;
  genre: string | null;
  durationSeconds: number | null;
  cover: Blob | null;
}

export type UploadEvent =
  | { type: 'progress'; progress: number }
  | { type: 'done'; song: Song };
