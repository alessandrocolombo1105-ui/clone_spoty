import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { AudioAnalyser } from '../../core/player/audio-analyser.service';

export type VisualizerMode = 'bars' | 'ring' | 'wave';

/** Spettro audio disegnato su canvas con i colori ambientali del brano. */
@Component({
  selector: 'app-visualizer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas #canvas aria-hidden="true"></canvas>`,
  styles: `
    :host { display: block; pointer-events: none; }
    canvas { display: block; width: 100%; height: 100%; }
  `,
})
export class Visualizer implements AfterViewInit {
  readonly mode = input<VisualizerMode>('bars');
  readonly count = input(48);

  private readonly analyser = inject(AudioAnalyser);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly destroyRef = inject(DestroyRef);

  private colors = ['#8b7bff', '#ff5fa2', '#2ec5d3'];
  private frame = 0;
  private tick = 0;
  private width = 0;
  private height = 0;

  ngAfterViewInit(): void {
    const canvas = this.canvas().nativeElement;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      this.width = rect.width;
      this.height = rect.height;
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    const loop = () => {
      this.draw(canvas);
      this.frame = requestAnimationFrame(loop);
    };
    this.frame = requestAnimationFrame(loop);

    this.destroyRef.onDestroy(() => {
      cancelAnimationFrame(this.frame);
      observer.disconnect();
    });
  }

  private draw(canvas: HTMLCanvasElement): void {
    const ctx = canvas.getContext('2d');
    if (!ctx || !this.width) return;
    if (this.tick++ % 20 === 0) this.readColors();

    const data = this.analyser.frequencies();
    const n = this.count();
    // Le basse frequenze occupano poche bande: scala logaritmica per distribuire meglio le barre
    const values = Array.from({ length: n }, (_, i) => {
      const start = Math.floor(Math.pow(i / n, 1.7) * (data.length * 0.72));
      const end = Math.max(start + 1, Math.floor(Math.pow((i + 1) / n, 1.7) * (data.length * 0.72)));
      let sum = 0;
      for (let j = start; j < end; j++) sum += data[j];
      return sum / (end - start) / 255;
    });

    ctx.clearRect(0, 0, this.width, this.height);
    switch (this.mode()) {
      case 'ring':
        this.drawRing(ctx, values);
        break;
      case 'wave':
        this.drawWave(ctx, values);
        break;
      default:
        this.drawBars(ctx, values);
    }
  }

  private drawBars(ctx: CanvasRenderingContext2D, values: number[]): void {
    const { width: w, height: h } = this;
    const gap = Math.max(1.5, w / values.length / 3.2);
    const barW = (w - gap * (values.length - 1)) / values.length;
    const gradient = ctx.createLinearGradient(0, h, w, 0);
    gradient.addColorStop(0, this.colors[0]);
    gradient.addColorStop(0.55, this.colors[1]);
    gradient.addColorStop(1, this.colors[2]);
    ctx.fillStyle = gradient;
    values.forEach((v, i) => {
      const barH = Math.max(barW * 0.9, v * h);
      const x = i * (barW + gap);
      ctx.beginPath();
      ctx.roundRect(x, (h - barH) / 2, barW, barH, barW / 2);
      ctx.fill();
    });
  }

  private drawWave(ctx: CanvasRenderingContext2D, values: number[]): void {
    const { width: w, height: h } = this;
    const gradient = ctx.createLinearGradient(0, 0, w, 0);
    gradient.addColorStop(0, this.colors[0]);
    gradient.addColorStop(0.5, this.colors[1]);
    gradient.addColorStop(1, this.colors[2]);
    for (const [sign, alpha] of [
      [1, 0.9],
      [-1, 0.35],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      values.forEach((v, i) => {
        const x = (i / (values.length - 1)) * w;
        ctx.lineTo(x, h / 2 - sign * v * h * 0.46);
      });
      ctx.lineTo(w, h / 2);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private drawRing(ctx: CanvasRenderingContext2D, values: number[]): void {
    const { width: w, height: h } = this;
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) * 0.34;
    const maxLen = Math.min(w, h) * 0.15;
    const total = values.length * 2;
    const conic = (ctx as { createConicGradient?: CanvasRenderingContext2D['createConicGradient'] }).createConicGradient;
    const gradient = conic ? conic.call(ctx, -Math.PI / 2, cx, cy) : ctx.createLinearGradient(0, 0, w, h);
    gradient.addColorStop(0, this.colors[0]);
    gradient.addColorStop(0.33, this.colors[1]);
    gradient.addColorStop(0.66, this.colors[2]);
    gradient.addColorStop(1, this.colors[0]);
    ctx.strokeStyle = gradient;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, (Math.PI * 2 * radius) / total / 2.2);
    for (let i = 0; i < total; i++) {
      // Specchiato: la metà destra ripete la sinistra, così il cerchio è simmetrico
      const v = values[i < values.length ? i : total - 1 - i];
      const angle = (i / total) * Math.PI * 2 - Math.PI / 2;
      const len = 3 + v * maxLen;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      ctx.lineTo(cx + Math.cos(angle) * (radius + len), cy + Math.sin(angle) * (radius + len));
      ctx.stroke();
    }
  }

  private readColors(): void {
    const style = getComputedStyle(document.documentElement);
    this.colors = [1, 2, 3].map((i, k) => style.getPropertyValue(`--amb-${i}`).trim() || this.colors[k]);
  }
}
