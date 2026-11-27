import { Observable } from 'rxjs';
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

/**
 * Contratti verso il backend. I componenti dipendono solo da queste classi astratte:
 * in app.config.ts si sceglie se usare l'implementazione HTTP reale o quella mock.
 */
export abstract class AuthApi {
  abstract login(request: LoginRequest): Observable<AuthSession>;
  abstract register(request: RegisterRequest): Observable<AuthSession>;
  abstract me(): Observable<User>;
}

export abstract class SongsApi {
  /** Brani caricati dall'utente autenticato. */
  abstract list(): Observable<Song[]>;
  abstract upload(data: SongUpload): Observable<UploadEvent>;
  abstract delete(id: number): Observable<void>;
  abstract setLiked(id: number, liked: boolean): Observable<void>;
  abstract recordPlay(id: number): Observable<void>;
  /** Restituisce un object URL (blob:) riproducibile dal tag <audio>. */
  abstract getAudioUrl(song: Song): Observable<string>;
}

/** Playlist dell'utente autenticato. Le operazioni sui brani restituiscono la playlist aggiornata. */
export abstract class PlaylistsApi {
  abstract list(): Observable<Playlist[]>;
  abstract create(input: PlaylistInput): Observable<Playlist>;
  abstract update(id: number, input: PlaylistInput): Observable<Playlist>;
  abstract delete(id: number): Observable<void>;
  abstract addSong(id: number, songId: number): Observable<Playlist>;
  abstract removeSong(id: number, songId: number): Observable<Playlist>;
}
