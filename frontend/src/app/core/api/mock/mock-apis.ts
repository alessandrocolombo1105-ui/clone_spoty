import { Injectable, inject } from '@angular/core';
import { Observable, defer } from 'rxjs';
import { TokenStorage } from '../../auth/token-storage';
import {
  AuthSession,
  LoginRequest,
  Playlist,
  PlaylistInput,
  RegisterRequest,
  Song,
  SongUpload,
  UploadEvent,
  User,
} from '../../models';
import { AuthApi, PlaylistsApi, SongsApi } from '../apis';
import { dbAdd, dbDelete, dbGet, dbGetAllByIndex, dbGetByIndex, dbPut } from './mock-db';
import { createMockToken, delay, hashPassword, httpError, userIdFromMockToken } from './mock-utils';

interface StoredUser extends User {
  passwordHash: string;
}

interface StoredSong extends Omit<Song, 'liked' | 'coverUrl'> {
  cover: Blob | null;
}

interface StoredFile {
  songId: number;
  blob: Blob;
}

interface StoredFavorite {
  userId: number;
  songId: number;
  likedAt: string;
}

function publicUser({ passwordHash: _hash, ...user }: StoredUser): User {
  return user;
}

function currentUserId(storage: TokenStorage): number {
  const id = userIdFromMockToken(storage.token);
  if (id === null) throw httpError(401, 'Sessione scaduta, accedi di nuovo');
  return id;
}

/** Backend finto: simula /auth/* salvando gli utenti in IndexedDB. */
@Injectable()
export class MockAuthApi extends AuthApi {
  private readonly storage = inject(TokenStorage);

  login({ email, password }: LoginRequest): Observable<AuthSession> {
    return defer(async () => {
      await delay(600);
      const user = await dbGetByIndex<StoredUser>('users', 'email', email.trim().toLowerCase());
      if (!user || user.passwordHash !== (await hashPassword(password))) {
        throw httpError(401, 'Email o password non corretti');
      }
      return { token: createMockToken(user.id), user: publicUser(user) };
    });
  }

  register({ username, email, password }: RegisterRequest): Observable<AuthSession> {
    return defer(async () => {
      await delay(700);
      const normalizedEmail = email.trim().toLowerCase();
      if (await dbGetByIndex('users', 'email', normalizedEmail)) {
        throw httpError(409, 'Esiste già un account con questa email');
      }
      if (await dbGetByIndex('users', 'username', username.trim())) {
        throw httpError(409, 'Questo username è già in uso');
      }
      const record = {
        username: username.trim(),
        email: normalizedEmail,
        passwordHash: await hashPassword(password),
        avatarUrl: null,
        createdAt: new Date().toISOString(),
      };
      const id = await dbAdd('users', record);
      const user: User = publicUser({ ...record, id });
      return { token: createMockToken(id), user };
    });
  }

  me(): Observable<User> {
    return defer(async () => {
      const user = await dbGet<StoredUser>('users', currentUserId(this.storage));
      if (!user) throw httpError(401, 'Sessione scaduta, accedi di nuovo');
      return publicUser(user);
    });
  }
}

/** Backend finto: simula /songs/* salvando metadati e file MP3 in IndexedDB. */
@Injectable()
export class MockSongsApi extends SongsApi {
  private readonly storage = inject(TokenStorage);
  private readonly coverUrls = new Map<number, string>();

  list(): Observable<Song[]> {
    return defer(async () => {
      const userId = currentUserId(this.storage);
      await delay(350);
      const [songs, favorites] = await Promise.all([
        dbGetAllByIndex<StoredSong>('songs', 'uploadedBy', userId),
        dbGetAllByIndex<StoredFavorite>('favorites', 'userId', userId),
      ]);
      const liked = new Set(favorites.map((f) => f.songId));
      return songs
        .map((s) => this.toSong(s, liked.has(s.id)))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
  }

  upload(data: SongUpload): Observable<UploadEvent> {
    return new Observable<UploadEvent>((subscriber) => {
      let progress = 0;
      const timer = setInterval(() => {
        progress = Math.min(progress + 6 + Math.random() * 14, 94);
        subscriber.next({ type: 'progress', progress });
      }, 110);

      (async () => {
        const userId = currentUserId(this.storage);
        if (!data.file.name.toLowerCase().endsWith('.mp3')) {
          throw httpError(415, 'Sono accettati solo file MP3');
        }
        await delay(900 + Math.random() * 600);
        const record: Omit<StoredSong, 'id'> = {
          title: data.title,
          artist: data.artist,
          album: data.album,
          genre: data.genre,
          durationSeconds: data.durationSeconds,
          fileName: data.file.name,
          fileSizeBytes: data.file.size,
          mimeType: 'audio/mpeg',
          uploadedBy: userId,
          playCount: 0,
          createdAt: new Date().toISOString(),
          cover: data.cover,
        };
        const id = await dbAdd('songs', record);
        await dbPut('files', { songId: id, blob: data.file } satisfies StoredFile);
        return this.toSong({ ...record, id }, false);
      })().then(
        (song) => {
          clearInterval(timer);
          subscriber.next({ type: 'progress', progress: 100 });
          subscriber.next({ type: 'done', song });
          subscriber.complete();
        },
        (error: unknown) => {
          clearInterval(timer);
          subscriber.error(error);
        },
      );

      return () => clearInterval(timer);
    });
  }

  delete(id: number): Observable<void> {
    return defer(async () => {
      const userId = currentUserId(this.storage);
      await delay(250);
      const song = await this.ownSong(id, userId);
      await Promise.all([
        dbDelete('songs', song.id),
        dbDelete('files', song.id),
        dbDelete('favorites', [userId, song.id]),
      ]);
      const cover = this.coverUrls.get(id);
      if (cover) URL.revokeObjectURL(cover);
      this.coverUrls.delete(id);
    });
  }

  setLiked(id: number, liked: boolean): Observable<void> {
    return defer(async () => {
      const userId = currentUserId(this.storage);
      await this.ownSong(id, userId);
      if (liked) {
        await dbPut('favorites', { userId, songId: id, likedAt: new Date().toISOString() } satisfies StoredFavorite);
      } else {
        await dbDelete('favorites', [userId, id]);
      }
    });
  }

  recordPlay(id: number): Observable<void> {
    return defer(async () => {
      const song = await this.ownSong(id, currentUserId(this.storage));
      await dbPut('songs', { ...song, playCount: song.playCount + 1 });
    });
  }

  getAudioUrl(song: Song): Observable<string> {
    return defer(async () => {
      const file = await dbGet<StoredFile>('files', song.id);
      if (!file) throw httpError(404, 'File audio non trovato');
      return URL.createObjectURL(file.blob);
    });
  }

  private async ownSong(id: number, userId: number): Promise<StoredSong> {
    const song = await dbGet<StoredSong>('songs', id);
    if (!song || song.uploadedBy !== userId) throw httpError(404, 'Brano non trovato');
    return song;
  }

  private toSong({ cover, ...song }: StoredSong, liked: boolean): Song {
    let coverUrl = this.coverUrls.get(song.id) ?? null;
    if (!coverUrl && cover) {
      coverUrl = URL.createObjectURL(cover);
      this.coverUrls.set(song.id, coverUrl);
    }
    return { ...song, coverUrl, liked };
  }
}

interface StoredPlaylist extends Playlist {
  userId: number;
}

function toPlaylist({ userId: _userId, ...playlist }: StoredPlaylist): Playlist {
  return playlist;
}

function cleanInput({ name, description }: PlaylistInput): PlaylistInput {
  const trimmed = name.trim();
  if (!trimmed) throw httpError(400, 'Il nome della playlist è obbligatorio');
  return { name: trimmed.slice(0, 100), description: description?.trim() || null };
}

/** Backend finto: simula /playlists/* salvando le playlist in IndexedDB. */
@Injectable()
export class MockPlaylistsApi extends PlaylistsApi {
  private readonly storage = inject(TokenStorage);

  list(): Observable<Playlist[]> {
    return defer(async () => {
      const userId = currentUserId(this.storage);
      await delay(250);
      const rows = await dbGetAllByIndex<StoredPlaylist>('playlists', 'userId', userId);
      return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map(toPlaylist);
    });
  }

  create(input: PlaylistInput): Observable<Playlist> {
    return defer(async () => {
      const userId = currentUserId(this.storage);
      await delay(250);
      const record = { ...cleanInput(input), userId, songIds: [], createdAt: new Date().toISOString() };
      const id = await dbAdd('playlists', record);
      return toPlaylist({ ...record, id });
    });
  }

  update(id: number, input: PlaylistInput): Observable<Playlist> {
    return this.change(id, (p) => ({ ...p, ...cleanInput(input) }));
  }

  delete(id: number): Observable<void> {
    return defer(async () => {
      await this.own(id);
      await dbDelete('playlists', id);
    });
  }

  addSong(id: number, songId: number): Observable<Playlist> {
    return this.change(id, (p) => {
      if (p.songIds.includes(songId)) throw httpError(409, 'Il brano è già in questa playlist');
      return { ...p, songIds: [...p.songIds, songId] };
    });
  }

  removeSong(id: number, songId: number): Observable<Playlist> {
    return this.change(id, (p) => ({ ...p, songIds: p.songIds.filter((s) => s !== songId) }));
  }

  private change(id: number, update: (p: StoredPlaylist) => StoredPlaylist): Observable<Playlist> {
    return defer(async () => {
      await delay(200);
      const next = update(await this.own(id));
      await dbPut('playlists', next);
      return toPlaylist(next);
    });
  }

  private async own(id: number): Promise<StoredPlaylist> {
    const playlist = await dbGet<StoredPlaylist>('playlists', id);
    if (!playlist || playlist.userId !== currentUserId(this.storage)) {
      throw httpError(404, 'Playlist non trovata');
    }
    return playlist;
  }
}
