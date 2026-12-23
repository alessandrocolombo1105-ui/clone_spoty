import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import { Song } from '../models';
import { PlayerService } from '../player/player.service';
import { hashString } from '../utils/format';

export type Palette = readonly [string, string, string];

const DEFAULT_PALETTE: Palette = ['hsl(250 92% 66%)', 'hsl(325 88% 62%)', 'hsl(190 85% 52%)'];

/**
 * Colori "ambientali" dell'interfaccia: seguono il brano in riproduzione.
 * Vengono estratti dalla copertina (o generati in modo stabile da titolo e artista)
 * e scritti nelle variabili CSS --amb-1/2/3, animate con una transizione morbida.
 */
@Injectable({ providedIn: 'root' })
export class AmbientService {
  private readonly player = inject(PlayerService);
  private request = 0;

  readonly palette = signal<Palette>(DEFAULT_PALETTE);

  constructor() {
    this.apply(DEFAULT_PALETTE);
    effect(() => {
      const song = this.player.current();
      untracked(() => void this.update(song));
    });
  }

  private async update(song: Song | null): Promise<void> {
    const id = ++this.request;
    let palette = DEFAULT_PALETTE;
    if (song) {
      palette =
        (song.coverUrl ? await paletteFromImage(song.coverUrl) : null) ?? paletteFromSeed(song.title + song.artist);
    }
    if (id !== this.request) return;
    this.palette.set(palette);
    this.apply(palette);
  }

  private apply(palette: Palette): void {
    const style = document.documentElement.style;
    palette.forEach((color, i) => style.setProperty(`--amb-${i + 1}`, color));
  }
}

export function paletteFromSeed(seed: string): Palette {
  const h = hashString(seed) % 360;
  return [`hsl(${h} 90% 64%)`, `hsl(${(h + 48) % 360} 86% 60%)`, `hsl(${(h + 290) % 360} 82% 56%)`];
}

/** Tre tinte dominanti (e sature) di un'immagine, campionata a 32×32. */
async function paletteFromImage(url: string): Promise<Palette | null> {
  try {
    const img = await loadImage(url);
    const size = 32;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    const buckets = Array.from({ length: 24 }, () => ({ weight: 0, hue: 0 }));
    for (let i = 0; i < data.length; i += 4) {
      const [h, s, l] = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      const weight = s * (1 - Math.abs(l - 0.5) * 2) + 0.02;
      const bucket = buckets[Math.floor(h / 15) % 24];
      bucket.weight += weight;
      bucket.hue += h * weight;
    }

    const ranked = buckets
      .map((b, i) => ({ i, weight: b.weight, hue: b.weight ? b.hue / b.weight : i * 15 }))
      .sort((a, b) => b.weight - a.weight);
    const picked: number[] = [];
    for (const b of ranked) {
      if (picked.length === 3) break;
      if (picked.every((p) => Math.min(Math.abs(p - b.hue), 360 - Math.abs(p - b.hue)) > 30)) picked.push(b.hue);
    }
    while (picked.length < 3) picked.push((picked[0] + 60 * picked.length) % 360);
    const [a, b, c] = picked.map((h) => Math.round(h));
    return [`hsl(${a} 85% 62%)`, `hsl(${b} 82% 58%)`, `hsl(${c} 80% 55%)`];
  } catch {
    return null;
  }
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}
