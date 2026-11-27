import { HttpClient, HttpEventType } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthSession, LoginRequest, RegisterRequest, Song, SongUpload, UploadEvent, User } from '../models';
import { AuthApi, SongsApi } from './apis';
import { toSession, toSong, toUser } from './mappers';

const API = environment.apiUrl;

/**
 * Implementazione reale. Gli endpoint sono una proposta (vedi README):
 * quando il backend sarà pronto si adattano solo i percorsi qui.
 */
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

@Injectable()
export class HttpSongsApi extends SongsApi {
  private readonly http = inject(HttpClient);

  list(): Observable<Song[]> {
    return this.http.get<unknown[]>(`${API}/songs`).pipe(map((rows) => rows.map(toSong)));
  }

  upload(data: SongUpload): Observable<UploadEvent> {
    const form = new FormData();
    form.append('file', data.file, data.file.name);
    form.append('title', data.title);
    form.append('artist', data.artist);
    if (data.album) form.append('album', data.album);
    if (data.genre) form.append('genre', data.genre);
    if (data.durationSeconds) form.append('durationSeconds', String(data.durationSeconds));
    if (data.cover) form.append('cover', data.cover, 'cover');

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

  recordPlay(id: number): Observable<void> {
    return this.http.post<void>(`${API}/songs/${id}/play`, {});
  }

  getAudioUrl(song: Song): Observable<string> {
    // Scaricato come blob così il token JWT viaggia nell'header (il tag <audio> non può inviarlo).
    return this.http
      .get(`${API}/songs/${song.id}/stream`, { responseType: 'blob' })
      .pipe(map((blob) => URL.createObjectURL(blob)));
  }
}
