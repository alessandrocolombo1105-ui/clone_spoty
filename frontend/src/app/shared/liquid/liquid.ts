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

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

// Gradiente "liquido": rumore frattale deformato su sé stesso (domain warping), colorato con
// i tre colori ambientali e illuminato come una superficie lucida che scorre.
const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform vec2 uMouse;
uniform float uBeat;
uniform float uDark;
uniform float uScale;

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

float field(vec2 p, float t, out vec2 q) {
  vec2 m = (uMouse - 0.5) * 0.9;
  q = vec2(fbm(p + vec2(0.0, t) + m), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 3.2 * q + vec2(1.7, 9.2) + t * 1.4),
                fbm(p + 3.2 * q + vec2(8.3, 2.8) - t * 1.2));
  return fbm(p + (3.6 + uBeat * 2.5) * r);
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / min(uRes.x, uRes.y) * (0.95 * uScale);
  float t = uTime * 0.07;
  vec2 q;
  float f = field(p, t, q);

  vec3 col = mix(uC1, uC2, smoothstep(0.15, 0.85, f * f * 1.9));
  col = mix(col, uC3, smoothstep(0.35, 1.1, length(q)));

  // Normale della superficie dal gradiente del campo: luce e riflesso "bagnato"
  float e = 0.02;
  vec2 dummy;
  float fx = field(p + vec2(e, 0.0), t, dummy) - f;
  float fy = field(p + vec2(0.0, e), t, dummy) - f;
  vec3 n = normalize(vec3(-fx / e * 0.028, -fy / e * 0.028, 1.0));
  vec3 l = normalize(vec3(-0.45, 0.6, 0.75));
  float diff = 0.8 + 0.3 * dot(n, l);
  float spec = pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 48.0);
  col = col * diff + spec * (0.4 + uBeat * 0.6);

  col = mix(col, col * col * 1.25, uDark * 0.4);
  gl_FragColor = vec4(col, 1.0);
}
`;

/**
 * Sfondo liquido in WebGL nei colori del brano (--amb-1/2/3). Scorre da solo, segue il
 * mouse, accelera e brilla con i bassi (--beat). Si ferma quando non è visibile.
 * Senza WebGL ripiega su un gradiente CSS.
 */
@Component({
  selector: 'app-liquid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.fallback]': 'failed()' },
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
  /** Velocità del movimento. */
  readonly speed = input(1);
  /** Zoom del motivo: valori più alti = onde più piccole. */
  readonly scale = input(1);
  /** Risoluzione interna rispetto ai pixel reali (più bassa = più leggero). */
  readonly quality = input(0.5);
  /** Forza la resa scura (es. viste sempre scure); null = segue il tema. */
  readonly dark = input<boolean | null>(null);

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
    const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' });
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

    const u = (name: string) => gl.getUniformLocation(program, name);
    const uRes = u('uRes');
    const uTime = u('uTime');
    const uC = [u('uC1'), u('uC2'), u('uC3')];
    const uMouse = u('uMouse');
    const uBeat = u('uBeat');
    const uDark = u('uDark');
    const uScale = u('uScale');

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2) * this.quality();
      canvas.width = Math.max(1, Math.round(rect.width * ratio));
      canvas.height = Math.max(1, Math.round(rect.height * ratio));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    resize();

    // Mouse (0..1) con inerzia
    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.tx = Math.min(Math.max((e.clientX - rect.left) / rect.width, -0.5), 1.5);
      mouse.ty = 1 - Math.min(Math.max((e.clientY - rect.top) / rect.height, -0.5), 1.5);
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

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

    const loop = (now: number) => {
      frame = 0;
      if (!visible || document.hidden) return;
      const style = getComputedStyle(root);
      const beat = parseFloat(style.getPropertyValue('--beat')) || 0;
      if (tick++ % 10 === 0) this.readColors(style);

      const dt = Math.min(now - last, 64) / 1000;
      last = now;
      if (!reduceMotion) time += dt * this.speed() * (1 + beat * 2.2);
      mouse.x += (mouse.tx - mouse.x) * 0.04;
      mouse.y += (mouse.ty - mouse.y) * 0.04;

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, time);
      this.colors.forEach((c, i) => gl.uniform3f(uC[i], c[0], c[1], c[2]));
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uBeat, beat);
      gl.uniform1f(uDark, (this.dark() ?? root.dataset['theme'] === 'dark') ? 1 : 0);
      gl.uniform1f(uScale, this.scale());
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      frame = requestAnimationFrame(loop);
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
