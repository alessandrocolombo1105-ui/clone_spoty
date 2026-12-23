import { Injectable, computed, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { SongsApi } from '../api/apis';
import { Song } from '../models';
import { ToastService } from '../ui/toast.service';
import { AudioAnalyser } from './audio-analyser.service';

export type RepeatMode = 'off' | 'all' | 'one';

const VOLUME_KEY = 'cs.volume';

/** Unico <audio> dell'app: coda, riproduzione, shuffle/repeat e controlli di sistema (Media Session). */
@Injectable({ providedIn: 'root' })
export class PlayerService {
  private readonly api = inject(SongsApi);
  private readonly toast = inject(ToastService);
  private readonly analyser = inject(AudioAnalyser);
  private readonly audio = new Audio();
  private objectUrl: string | null = null;
  private loading?: Subscription;

  readonly queue = signal<Song[]>([]);
  readonly index = signal(-1);
  readonly current = computed(() => this.queue()[this.index()] ?? null);
  readonly isPlaying = signal(false);
  readonly isLoading = signal(false);
  readonly currentTime = signal(0);
  readonly duration = signal(0);
  readonly volume = signal(readVolume());
  readonly muted = signal(false);
  readonly shuffle = signal(false);
  readonly repeat = signal<RepeatMode>('off');

  constructor() {
    const a = this.audio;
    a.preload = 'auto';
    a.volume = this.volume();
    a.addEventListener('play', () => {
      this.isPlaying.set(true);
      this.analyser.setActive(true);
    });
    a.addEventListener('pause', () => {
      this.isPlaying.set(false);
      this.analyser.setActive(false);
    });
    a.addEventListener('timeupdate', () => this.currentTime.set(a.currentTime));
    a.addEventListener('durationchange', () => {
      if (Number.isFinite(a.duration)) this.duration.set(a.duration);
    });
    a.addEventListener('waiting', () => this.isLoading.set(true));
    a.addEventListener('playing', () => this.isLoading.set(false));
    a.addEventListener('canplay', () => this.isLoading.set(false));
    a.addEventListener('ended', () => this.next(true));
    a.addEventListener('error', () => {
      if (!a.getAttribute('src')) return;
      this.isLoading.set(false);
      this.toast.show('Impossibile riprodurre questo file', 'error');
    });
    this.setupMediaSession();
  }

  /** Riproduce una lista partendo da un brano. */
  playQueue(songs: Song[], startIndex = 0): void {
    if (!songs.length) return;
    this.queue.set([...songs]);
    this.index.set(Math.min(Math.max(startIndex, 0), songs.length - 1));
    this.load();
  }

  playShuffled(songs: Song[]): void {
    if (!songs.length) return;
    this.shuffle.set(true);
    this.playQueue(songs, Math.floor(Math.random() * songs.length));
  }

  toggle(): void {
    if (!this.current()) return;
    if (this.audio.paused) this.play();
    else this.audio.pause();
  }

  next(auto = false): void {
    const length = this.queue().length;
    if (!length) return;
    if (auto && this.repeat() === 'one') {
      this.seek(0);
      this.play();
      return;
    }
    let i: number;
    if (this.shuffle() && length > 1) {
      do i = Math.floor(Math.random() * length);
      while (i === this.index());
    } else {
      i = this.index() + 1;
      if (i >= length) {
        if (auto && this.repeat() === 'off') {
          this.audio.pause();
          this.seek(0);
          return;
        }
        i = 0;
      }
    }
    this.index.set(i);
    this.load();
  }

  previous(): void {
    if (!this.queue().length) return;
    if (this.audio.currentTime > 3) {
      this.seek(0);
      return;
    }
    let i = this.index() - 1;
    if (i < 0) i = this.repeat() === 'all' ? this.queue().length - 1 : 0;
    this.index.set(i);
    this.load();
  }

  seek(seconds: number): void {
    if (!Number.isFinite(seconds)) return;
    this.audio.currentTime = seconds;
    this.currentTime.set(seconds);
  }

  setVolume(value: number): void {
    const v = Math.min(Math.max(value, 0), 1);
    this.audio.volume = v;
    this.volume.set(v);
    if (v > 0 && this.muted()) this.toggleMute();
    try {
      localStorage.setItem(VOLUME_KEY, String(v));
    } catch {
      /* ignore */
    }
  }

  toggleMute(): void {
    this.muted.update((m) => !m);
    this.audio.muted = this.muted();
  }

  toggleShuffle(): void {
    this.shuffle.update((s) => !s);
  }

  cycleRepeat(): void {
    this.repeat.update((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
  }

  /** Da chiamare quando un brano viene eliminato dalla libreria. */
  removeSong(id: number): void {
    const queue = this.queue();
    const i = queue.findIndex((s) => s.id === id);
    if (i < 0) return;
    if (i === this.index()) {
      this.reset();
      return;
    }
    if (i < this.index()) this.index.update((x) => x - 1);
    this.queue.set(queue.filter((s) => s.id !== id));
  }

  /** Ferma tutto e svuota la coda (es. al logout). */
  reset(): void {
    this.loading?.unsubscribe();
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    this.revoke();
    this.queue.set([]);
    this.index.set(-1);
    this.currentTime.set(0);
    this.duration.set(0);
    this.isPlaying.set(false);
    this.isLoading.set(false);
    if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
  }

  private load(): void {
    const song = this.current();
    if (!song) return;
    this.loading?.unsubscribe();
    this.audio.pause();
    this.isLoading.set(true);
    this.currentTime.set(0);
    this.duration.set(song.durationSeconds ?? 0);

    this.loading = this.api.getAudioUrl(song).subscribe({
      next: (url) => {
        this.revoke();
        this.objectUrl = url;
        this.audio.src = url;
        this.play();
        this.updateMediaSession(song);
        this.api.recordPlay(song.id).subscribe({ error: () => undefined });
      },
      error: () => {
        this.isLoading.set(false);
        this.toast.show(`Impossibile riprodurre “${song.title}”`, 'error');
      },
    });
  }

  /** Salta a un brano già in coda (usato dalla lista "A seguire"). */
  jumpTo(index: number): void {
    if (index < 0 || index >= this.queue().length) return;
    this.index.set(index);
    this.load();
  }

  private play(): void {
    // Il contesto audio va creato dopo un gesto dell'utente: il primo play è il momento giusto.
    this.analyser.attach(this.audio);
    this.audio.play().catch(() => {
      this.isPlaying.set(false);
      this.isLoading.set(false);
    });
  }

  private revoke(): void {
    if (this.objectUrl?.startsWith('blob:')) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null;
  }

  private setupMediaSession(): void {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    ms.setActionHandler('play', () => this.play());
    ms.setActionHandler('pause', () => this.audio.pause());
    ms.setActionHandler('previoustrack', () => this.previous());
    ms.setActionHandler('nexttrack', () => this.next());
    ms.setActionHandler('seekto', (details) => {
      if (details.seekTime !== undefined) this.seek(details.seekTime);
    });
  }

  private updateMediaSession(song: Song): void {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: song.title,
      artist: song.artist,
      album: song.album ?? '',
      artwork: song.coverUrl ? [{ src: song.coverUrl, sizes: '512x512' }] : [],
    });
  }
}

function readVolume(): number {
  try {
    const v = Number(localStorage.getItem(VOLUME_KEY));
    return localStorage.getItem(VOLUME_KEY) !== null && v >= 0 && v <= 1 ? v : 0.8;
  } catch {
    return 0.8;
  }
}
