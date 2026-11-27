import { Observable } from 'rxjs';
import { AuthSession, LoginRequest, RegisterRequest, Song, SongUpload, UploadEvent, User } from '../models';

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
