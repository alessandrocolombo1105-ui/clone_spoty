import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { AuthApi } from '../api/apis';
import { LibraryService } from '../library/library.service';
import { AuthSession, LoginRequest, RegisterRequest } from '../models';
import { PlayerService } from '../player/player.service';
import { PlaylistService } from '../playlists/playlist.service';
import { TokenStorage } from './token-storage';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApi);
  private readonly storage = inject(TokenStorage);
  private readonly router = inject(Router);
  private readonly player = inject(PlayerService);
  private readonly library = inject(LibraryService);
  private readonly playlists = inject(PlaylistService);

  private readonly currentUser = signal(this.storage.token ? this.storage.user : null);

  readonly user = this.currentUser.asReadonly();
  readonly isAuthenticated = computed(() => this.currentUser() !== null);

  login(request: LoginRequest): Observable<AuthSession> {
    return this.api.login(request).pipe(tap((session) => this.startSession(session)));
  }

  register(request: RegisterRequest): Observable<AuthSession> {
    return this.api.register(request).pipe(tap((session) => this.startSession(session)));
  }

  logout(): void {
    this.storage.clear();
    this.currentUser.set(null);
    this.player.reset();
    this.library.reset();
    this.playlists.reset();
    void this.router.navigateByUrl('/login');
  }

  private startSession(session: AuthSession): void {
    this.storage.save(session);
    this.currentUser.set(session.user);
  }
}
