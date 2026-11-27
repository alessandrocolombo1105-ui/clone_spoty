import { Injectable, signal } from '@angular/core';

type AudioContextCtor = typeof AudioContext;

/**
 * Analisi in tempo reale dell'audio in riproduzione (Web Audio API).
 * Alimenta i visualizer e la variabile CSS `--beat` (0..1, energia dei bassi),
 * che fa "respirare" sfondo, copertine e pulsanti a tempo di musica.
 */
@Injectable({ providedIn: 'root' })
export class AudioAnalyser {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private data: Uint8Array<ArrayBuffer> = new Uint8Array(64);
  private active = false;
  private frame = 0;
  private beat = 0;

  /** true quando l'analisi è collegata all'audio (dopo il primo play). */
  readonly available = signal(false);

  /** Collega l'elemento <audio> (una sola volta) e riattiva il contesto audio. */
  attach(audio: HTMLAudioElement): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    try {
      const Ctor: AudioContextCtor | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextCtor }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      const source = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      this.ctx = ctx;
      this.analyser = analyser;
      this.data = new Uint8Array(analyser.frequencyBinCount);
      this.available.set(true);
      void ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  setActive(active: boolean): void {
    this.active = active;
    if (active && !this.frame) this.frame = requestAnimationFrame(this.loop);
  }

  /** Spettro corrente (0..255 per banda). Da fermo i valori si spengono dolcemente. */
  frequencies(): Uint8Array<ArrayBuffer> {
    if (this.analyser && this.active) {
      this.analyser.getByteFrequencyData(this.data);
    } else {
      for (let i = 0; i < this.data.length; i++) this.data[i] = Math.floor(this.data[i] * 0.9);
    }
    return this.data;
  }

  private readonly loop = () => {
    const data = this.frequencies();
    let sum = 0;
    for (let i = 1; i < 9; i++) sum += data[i] ?? 0;
    const energy = Math.pow(sum / (8 * 255), 1.6);
    this.beat = this.beat * 0.72 + energy * 0.28;
    document.documentElement.style.setProperty('--beat', this.beat.toFixed(3));

    if (!this.active && this.beat < 0.005) {
      document.documentElement.style.setProperty('--beat', '0');
      this.frame = 0;
      return;
    }
    this.frame = requestAnimationFrame(this.loop);
  };
}
