import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';

const BLOBS = 6;

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

// Liquido denso: rumore frattale deformato lentamente (domain warping) nei colori ambientali.
// In modalità "cursore" è visibile solo dentro una goccia gelatinosa (metaball) che segue il
// mouse lasciando una scia: bordi che ondeggiano, volume e riflessi da superficie bagnata.
const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform float uBeat;
uniform float uDark;
uniform float uScale;
uniform float uMode;
uniform float uPresence;
uniform vec2 uBlob[${BLOBS}];
uniform float uRad[${BLOBS}];

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = m * p;
    a *= 0.5;
  }
  return v;
}

float liquid(vec2 p, float t, out vec2 q) {
  q = vec2(fbm(p * 0.9 + vec2(0.0, t)), fbm(p * 0.9 + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 2.6 * q + vec2(1.7, 9.2) + t * 0.8),
                fbm(p + 2.6 * q + vec2(8.3, 2.8) - t * 0.7));
  return fbm(p + (2.8 + uBeat * 2.2) * r);
}

// Campo delle gocce: somma di metaball con bordo che "trema" come gelatina
float goo(vec2 px) {
  float wobble = (noise(px * 0.011 + vec2(uTime * 0.7, -uTime * 0.5)) - 0.5) * 0.45;
  float f = 0.0;
  for (int i = 0; i < ${BLOBS}; i++) {
    vec2 d = px - uBlob[i];
    f += uRad[i] * uRad[i] / (dot(d, d) + 1.0);
  }
  return f * (1.0 + wobble) * uPresence;
}

void main() {
  vec2 px = gl_FragCoord.xy;
  float alpha = 1.0;
  float g = 2.0;
  vec2 gradG = vec2(0.0);

  if (uMode > 0.5) {
    g = goo(px);
    if (g < 0.6) {
      gl_FragColor = vec4(0.0);
      return;
    }
    alpha = smoothstep(0.88, 1.06, g);
    float e = 2.0;
    gradG = vec2(goo(px + vec2(e, 0.0)) - goo(px - vec2(e, 0.0)),
                 goo(px + vec2(0.0, e)) - goo(px - vec2(0.0, e))) / (2.0 * e);
  }

  vec2 p = (px - 0.5 * uRes) / min(uRes.x, uRes.y) * (1.2 * uScale);
  float t = uTime * 0.045;
  vec2 q;
  float f = liquid(p, t, q);

  vec3 col = mix(uC1, uC2, smoothstep(0.2, 0.8, f * f * 1.8));
  col = mix(col, uC3, smoothstep(0.4, 1.1, length(q)));

  // Pendenza della superficie: onde del liquido + volume della goccia (ripida sui bordi)
  float e2 = 0.03;
  vec2 dq;
  vec2 slope = vec2(liquid(p + vec2(e2, 0.0), t, dq) - f, liquid(p + vec2(0.0, e2), t, dq) - f) / e2 * 0.05;
  slope += gradG * 40.0;
  vec3 n = normalize(vec3(-slope, 1.0));
  vec3 l = normalize(vec3(-0.45, 0.6, 0.75));
  float diff = 0.78 + 0.32 * dot(n, l);
  float spec = pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 36.0);
  col = col * diff + spec * (0.6 + uBeat * 0.6);

  // Bordo più scuro: dà spessore alla goccia
  if (uMode > 0.5) col *= 1.0 - (1.0 - smoothstep(1.0, 1.9, g)) * 0.22;

  col = mix(col, col * col * 1.25, uDark * 0.4);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

/**
 * Liquido denso in WebGL nei colori del brano (--amb-1/2/3), che accelera e brilla con i
 * bassi (--beat). `mode="full"` riempie tutto il riquadro; `mode="cursor"` mostra solo una
 * goccia gelatinosa che segue il mouse. Si ferma quando non è visibile; senza WebGL
 * ripiega su un gradiente CSS (solo in modalità full).
 */
@Component({
  selector: 'app-liquid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.fallback]': "failed() && mode() === 'full'" },
  template: `<canvas #canvas aria-hidden="true"></canvas>`,
  styles: `
    :host { display: block; position: relative; overflow: hidden; pointer-events: none; }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    :host(.fallback) {
      background:
        radial-gradient(circle at 20% 20%, var(--amb-1), transparent 55%),
        radial-gradient(circle at 80% 30%, var(--amb-2), transparent 55%),
        radial-gradient(circle at 50% 90%, var(--amb-3), transparent 60%);
    }
    :host(.fallback) canvas { display: none; }
  `,
})
export class Liquid implements AfterViewInit {
  readonly mode = input<'full' | 'cursor'>('full');
  /** Velocità del movimento. */
  readonly speed = input(1);
  /** Zoom del motivo: valori più alti = onde più piccole. */
  readonly scale = input(1);
  /** Risoluzione interna rispetto ai pixel reali (più bassa = più leggero). */
  readonly quality = input(0.5);
  /** Forza la resa scura (es. viste sempre scure); null = segue il tema. */
  readonly dark = input<boolean | null>(null);
  /** Raggio della goccia principale in px (modalità cursore). */
  readonly radius = input(120);

  protected readonly failed = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly destroyRef = inject(DestroyRef);

  private colors: number[][] = [
    [0.55, 0.48, 1],
    [1, 0.37, 0.64],
    [0.18, 0.77, 0.83],
  ];

  ngAfterViewInit(): void {
    const canvas = this.canvas().nativeElement;
    const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
    const program = gl && createProgram(gl);
    if (!gl || !program) {
      this.failed.set(true);
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
    gl.clearColor(0, 0, 0, 0);

    const u = (name: string) => gl.getUniformLocation(program, name);
    const uRes = u('uRes');
    const uTime = u('uTime');
    const uC = [u('uC1'), u('uC2'), u('uC3')];
    const uBeat = u('uBeat');
    const uDark = u('uDark');
    const uScale = u('uScale');
    const uMode = u('uMode');
    const uPresence = u('uPresence');
    const uBlob = u('uBlob');
    const uRad = u('uRad');

    let ratio = 1;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      ratio = Math.min(window.devicePixelRatio || 1, 2) * this.quality();
      canvas.width = Math.max(1, Math.round(rect.width * ratio));
      canvas.height = Math.max(1, Math.round(rect.height * ratio));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    resize();

    // Gocce: la prima insegue il mouse, le altre inseguono la precedente (scia viscosa)
    const blobs = Array.from({ length: BLOBS }, () => ({ x: 0, y: 0 }));
    const blobData = new Float32Array(BLOBS * 2);
    const radData = new Float32Array(BLOBS);
    const pointer = { x: 0, y: 0, inside: false };
    let presence = 0;

    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.inside =
        e.pointerType !== 'touch' &&
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      pointer.x = (e.clientX - rect.left) * ratio;
      pointer.y = (rect.bottom - e.clientY) * ratio;
    };
    const onLeave = () => (pointer.inside = false);
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    let visible = true;
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !frame) frame = requestAnimationFrame(loop);
    });
    intersection.observe(canvas);

    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const root = document.documentElement;
    let time = Math.random() * 100;
    let last = performance.now();
    let tick = 0;
    let frame = 0;
    let cleared = false;

    const loop = (now: number) => {
      frame = 0;
      if (!visible || document.hidden) return;
      frame = requestAnimationFrame(loop);

      const cursor = this.mode() === 'cursor';
      const dt = Math.min(now - last, 64) / 1000;
      last = now;

      if (cursor) {
        const wasHidden = presence < 0.01;
        presence += ((pointer.inside ? 1 : 0) - presence) * (pointer.inside ? 0.08 : 0.04);
        if (wasHidden && pointer.inside) blobs.forEach((b) => ((b.x = pointer.x), (b.y = pointer.y)));
        if (presence < 0.005 && !pointer.inside) {
          if (!cleared) {
            gl.clear(gl.COLOR_BUFFER_BIT);
            cleared = true;
          }
          return;
        }
        cleared = false;
        blobs.forEach((b, i) => {
          const target = i === 0 ? pointer : blobs[i - 1];
          const k = i === 0 ? 0.2 : 0.17 - i * 0.018;
          b.x += (target.x - b.x) * k;
          b.y += (target.y - b.y) * k;
          blobData[i * 2] = b.x;
          blobData[i * 2 + 1] = b.y;
        });
      }

      const style = getComputedStyle(root);
      const beat = parseFloat(style.getPropertyValue('--beat')) || 0;
      if (tick++ % 10 === 0) this.readColors(style);
      if (!reduceMotion) time += dt * this.speed() * (1 + beat * 2);

      const base = this.radius() * ratio * (1 + beat * 0.3);
      for (let i = 0; i < BLOBS; i++) radData[i] = base * (1 - i * 0.12);

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, time);
      this.colors.forEach((c, i) => gl.uniform3f(uC[i], c[0], c[1], c[2]));
      gl.uniform1f(uBeat, beat);
      gl.uniform1f(uDark, (this.dark() ?? root.dataset['theme'] === 'dark') ? 1 : 0);
      gl.uniform1f(uScale, this.scale());
      gl.uniform1f(uMode, cursor ? 1 : 0);
      gl.uniform1f(uPresence, cursor ? presence : 1);
      gl.uniform2fv(uBlob, blobData);
      gl.uniform1fv(uRad, radData);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const onVisibility = () => {
      if (!document.hidden && !frame) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    frame = requestAnimationFrame(loop);

    this.destroyRef.onDestroy(() => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    });
  }

  private readColors(style: CSSStyleDeclaration): void {
    this.colors = this.colors.map((prev, i) => parseColor(style.getPropertyValue(`--amb-${i + 1}`)) ?? prev);
  }
}

function parseColor(value: string): number[] | null {
  const match = value.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  return match ? [Number(match[1]) / 255, Number(match[2]) / 255, Number(match[3]) / 255] : null;
}

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('Liquid shader:', gl.getShaderInfoLog(shader));
      return null;
    }
    return shader;
  };
  const vs = compile(gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}
