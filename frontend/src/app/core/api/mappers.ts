import { AuthSession, Playlist, Song, User } from '../models';

type Raw = Record<string, unknown>;

/** Primo valore definito tra più nomi di campo: accetta sia camelCase che snake_case dal backend. */
function pick(raw: Raw, ...keys: string[]): unknown {
  for (const key of keys) {
    if (raw[key] !== undefined) return raw[key];
  }
  return undefined;
}

function str(value: unknown): string | null {
  return value === null || value === undefined || value === '' ? null : String(value);
}

function num(value: unknown): number | null {
  const n = Number(value);
  return value === null || value === undefined || Number.isNaN(n) ? null : n;
}

/** Il backend manda uploadedBy come { id, username }: teniamo solo l'id. */
function toId(value: unknown): number {
  if (value && typeof value === 'object') return Number((value as Raw)['id'] ?? 0);
  return Number(value ?? 0);
}

export function toUser(input: unknown): User {
  const r = (input ?? {}) as Raw;
  return {
    id: Number(pick(r, 'id')),
    username: String(pick(r, 'username') ?? ''),
    email: String(pick(r, 'email') ?? ''),
    avatarUrl: str(pick(r, 'avatarUrl', 'avatar_url')),
    createdAt: String(pick(r, 'createdAt', 'created_at') ?? new Date().toISOString()),
  };
}

export function toSession(input: unknown): AuthSession {
  const r = (input ?? {}) as Raw;
  return {
    token: String(pick(r, 'token', 'accessToken', 'access_token') ?? ''),
    user: toUser(pick(r, 'user')),
  };
}

export function toSong(input: unknown): Song {
  const r = (input ?? {}) as Raw;
  return {
    id: Number(pick(r, 'id')),
    title: String(pick(r, 'title') ?? ''),
    artist: String(pick(r, 'artist') ?? ''),
    album: str(pick(r, 'album')),
    genre: str(pick(r, 'genre')),
    durationSeconds: num(pick(r, 'durationSeconds', 'duration_seconds')),
    fileName: String(pick(r, 'fileName', 'file_name') ?? ''),
    fileSizeBytes: Number(pick(r, 'fileSizeBytes', 'file_size_bytes') ?? 0),
    mimeType: String(pick(r, 'mimeType', 'mime_type') ?? 'audio/mpeg'),
    coverUrl: str(pick(r, 'coverUrl', 'cover_url')),
    uploadedBy: toId(pick(r, 'uploadedBy', 'uploaded_by')),
    playCount: Number(pick(r, 'playCount', 'play_count') ?? 0),
    liked: Boolean(pick(r, 'liked', 'isLiked', 'is_liked', 'favorite')),
    createdAt: String(pick(r, 'createdAt', 'created_at') ?? new Date().toISOString()),
  };
}

export function toPlaylist(input: unknown): Playlist {
  const r = (input ?? {}) as Raw;
  const ids = pick(r, 'songIds', 'song_ids');
  return {
    id: Number(pick(r, 'id')),
    name: String(pick(r, 'name') ?? ''),
    description: str(pick(r, 'description')),
    songIds: Array.isArray(ids) ? ids.map(Number) : [],
    createdAt: String(pick(r, 'createdAt', 'created_at') ?? new Date().toISOString()),
  };
}
