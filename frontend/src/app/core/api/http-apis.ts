import { HttpClient, HttpEventType, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { EMPTY, Observable, expand, filter, map, of, reduce } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TokenStorage } from '../auth/token-storage';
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
} from '../models';
import { AuthApi, PlaylistsApi, SongsApi } from './apis';
import { toPlaylist, toSession, toSong, toUser } from './mappers';

const API = environment.apiUrl;

/** Massimo consentito dal backend per `limit` su GET /api/songs. */
const PAGE_SIZE = 100;

/** Client delle rotte /api/auth del backend Express. */
@Injectable()
export class HttpAuthApi extends AuthApi {
  private readonly http = inject(HttpClient);

  login(request: LoginRequest): Observable<AuthSession> {
    return this.http.post(`${API}/auth/login`, request).pipe(map(toSession));
  }

  register(request: RegisterRequest): Observable<AuthSession> {
    return this.http.post(`${API}/auth/register`, request).pipe(map(toSession));
  }

  me(): Observable<User> {
    return this.http.get(`${API}/auth/me`).pipe(map(toUser));
  }
}

/** Client delle rotte /api/songs del backend Express. */
@Injectable()
export class HttpSongsApi extends SongsApi {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(TokenStorage);

  /** Solo i brani dell'utente (`mine=true`), scaricando tutte le pagine. */
  list(): Observable<Song[]> {
    const page = (offset: number) =>
      this.http.get<unknown[]>(`${API}/songs`, {
        params: new HttpParams().set('mine', 'true').set('limit', PAGE_SIZE).set('offset', offset),
      });

    let offset = 0;
    return page(0).pipe(
      expand((rows) => {
        if (rows.length < PAGE_SIZE) return EMPTY;
        offset += PAGE_SIZE;
        return page(offset);
      }),
      reduce((all, rows) => all.concat(rows.map(toSong)), [] as Song[]),
    );
  }

  upload(data: SongUpload): Observable<UploadEvent> {
    // Il backend accetta un solo file (campo "file"): la copertina non viene inviata.
    const form = new FormData();
    form.append('file', data.file, data.file.name);
    form.append('title', data.title);
    form.append('artist', data.artist);
    if (data.album) form.append('album', data.album);
    if (data.genre) form.append('genre', data.genre);
    if (data.durationSeconds) form.append('durationSeconds', String(data.durationSeconds));

    return this.http
      .post(`${API}/songs`, form, { reportProgress: true, observe: 'events' })
      .pipe(
        map((event): UploadEvent | null => {
          if (event.type === HttpEventType.UploadProgress) {
            return { type: 'progress', progress: event.total ? (event.loaded / event.total) * 100 : 0 };
          }
          if (event.type === HttpEventType.Response) {
            return { type: 'done', song: toSong(event.body) };
          }
          return null;
        }),
        filter((event): event is UploadEvent => event !== null),
      );
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${API}/songs/${id}`);
  }

  setLiked(id: number, liked: boolean): Observable<void> {
    const url = `${API}/songs/${id}/like`;
    return liked ? this.http.put<void>(url, {}) : this.http.delete<void>(url);
  }

  /** Il backend conta l'ascolto da solo quando parte lo stream: niente da chiamare. */
  recordPlay(): Observable<void> {
    return of(undefined);
  }

  /**
   * URL di streaming diretto: il backend accetta il token in query perché <audio> non può
   * inviare header, e supporta Range, quindi la riproduzione parte subito e il seek funziona.
   */
  getAudioUrl(song: Song): Observable<string> {
    const token = this.storage.token ?? '';
    return of(`${API}/songs/${song.id}/stream?token=${encodeURIComponent(token)}`);
  }
}

/** Client delle rotte /api/playlists del backend Express. */
@Injectable()
export class HttpPlaylistsApi extends PlaylistsApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API}/playlists`;

  list(): Observable<Playlist[]> {
    return this.http.get<unknown[]>(this.url).pipe(map((rows) => rows.map(toPlaylist)));
  }

  create(input: PlaylistInput): Observable<Playlist> {
    return this.http.post(this.url, input).pipe(map(toPlaylist));
  }

  update(id: number, input: PlaylistInput): Observable<Playlist> {
    return this.http.patch(`${this.url}/${id}`, input).pipe(map(toPlaylist));
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  addSong(id: number, songId: number): Observable<Playlist> {
    return this.http.post(`${this.url}/${id}/songs`, { songId }).pipe(map(toPlaylist));
  }

  removeSong(id: number, songId: number): Observable<Playlist> {
    return this.http.delete(`${this.url}/${id}/songs/${songId}`).pipe(map(toPlaylist));
  }
}
