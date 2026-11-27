import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { AuthApi, PlaylistsApi, SongsApi } from './core/api/apis';
import { HttpAuthApi, HttpPlaylistsApi, HttpSongsApi } from './core/api/http-apis';
import { MockAuthApi, MockPlaylistsApi, MockSongsApi } from './core/api/mock/mock-apis';
import { authInterceptor } from './core/auth/auth.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([authInterceptor])),
    { provide: LOCALE_ID, useValue: 'it-IT' },
    // Backend finto (IndexedDB) o reale: si cambia da environment.ts.
    { provide: AuthApi, useClass: environment.useMockApi ? MockAuthApi : HttpAuthApi },
    { provide: SongsApi, useClass: environment.useMockApi ? MockSongsApi : HttpSongsApi },
    { provide: PlaylistsApi, useClass: environment.useMockApi ? MockPlaylistsApi : HttpPlaylistsApi },
  ],
};
