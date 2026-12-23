import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';

/*
 * Sfondo con "ripple distortion": un dipinto liquido nei colori del brano visto attraverso
 * una superficie d'acqua. Il cursore genera onde che si propagano, rimbalzano sui bordi e si
 * smorzano; le onde deformano (rifrangono) il dipinto e catturano la luce sulle creste.
 * Con la musica, i colpi di basso fanno cadere qualche goccia qua e là.
 */

const VERTEX = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const HEADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
`;

// Dipinto di base: rumore frattale deformato su sé stesso, che scorre lentissimo
const BASE = HEADER + `
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform float uTime;
uniform float uAspect;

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
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}
void main() {
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 1.3;
  float t = uTime * 0.03;
  vec2 q = vec2(fbm(p * 0.9 + vec2(0.0, t)), fbm(p * 0.9 + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 2.6 * q + vec2(1.7, 9.2) + t * 0.8), fbm(p + 2.6 * q + vec2(8.3, 2.8) - t * 0.7));
  float f = fbm(p + 2.8 * r);
  vec3 c = mix(uC1, uC2, smoothstep(0.25, 0.75, f * f * 2.0));
  c = mix(c, uC3, smoothstep(0.45, 0.95, length(q)));
  // Venature: danno qualcosa da deformare, così le onde si vedono bene
  float veins = fbm(p * 6.0 + 4.0 * r);
  c *= 0.7 + 0.45 * smoothstep(0.3, 0.8, veins);
  o = vec4(c, 1.0);
}`;

// Aggiunge una "spinta" verso il basso lungo il percorso del cursore (canale r = altezza)
const DROP = HEADER + `
uniform sampler2D uWave;
uniform vec2 uA;
uniform vec2 uB;
uniform float uRadius;
uniform float uStrength;
uniform float uAspect;
void main() {
  vec2 s = vec2(uAspect, 1.0);
  vec2 p = vUv * s;
  vec2 a = uA * s;
  vec2 ab = uB * s - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  float d = length(p - a - ab * h);
  float k = exp(-d * d / (uRadius * uRadius));
  vec4 w = texture(uWave, vUv);
  w.r -= k * uStrength;
  o = w;
}`;

// Equazione delle onde: r = altezza attuale, g = altezza precedente
const STEP = HEADER + `
uniform sampler2D uWave;
uniform vec2 uTexel;
uniform float uDamping;
void main() {
  vec2 s = texture(uWave, vUv).rg;
  float sum = texture(uWave, vUv + vec2(uTexel.x, 0.0)).r
            + texture(uWave, vUv - vec2(uTexel.x, 0.0)).r
            + texture(uWave, vUv + vec2(0.0, uTexel.y)).r
            + texture(uWave, vUv - vec2(0.0, uTexel.y)).r;
  float h = (sum * 0.5 - s.g) * uDamping;
  o = vec4(h, s.r, 0.0, 1.0);
}`;

// Resa: il dipinto visto attraverso l'acqua (rifrazione) + luce e riflessi sulle creste
const DISPLAY = HEADER + `
uniform sampler2D uWave;
uniform sampler2D uBase;
uniform vec2 uTexel;
uniform float uDark;
uniform float uBeat;
void main() {
  float hL = texture(uWave, vUv - vec2(uTexel.x, 0.0)).r;
  float hR = texture(uWave, vUv + vec2(uTexel.x, 0.0)).r;
  float hD = texture(uWave, vUv - vec2(0.0, uTexel.y)).r;
  float hU = texture(uWave, vUv + vec2(0.0, uTexel.y)).r;
  vec2 grad = vec2(hR - hL, hU - hD);

  vec3 c = texture(uBase, vUv + grad * 0.045).rgb;
  // Leggera aberrazione cromatica sulle onde più forti
  c.r = mix(c.r, texture(uBase, vUv + grad * 0.06).r, 0.6);
  c.b = mix(c.b, texture(uBase, vUv + grad * 0.03).b, 0.6);

  vec3 n = normalize(vec3(-grad * 2.2, 1.0));
  vec3 l = normalize(vec3(-0.45, 0.6, 0.75));
  float diff = 0.9 + 0.2 * dot(n, l);
  float spec = pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 60.0);
  c = c * diff + spec * (0.75 + uBeat * 0.4);
  c = mix(c, c * c * 1.25, uDark * 0.45);
  o = vec4(c, 1.0);
}`;

interface Fbo {
  tex: WebGLTexture;
  fb: WebGLFramebuffer;
  w: number;
  h: number;
}

interface Program {
  program: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

@Component({
  selector: 'app-ripple',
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
export class Ripple implements AfterViewInit {
  protected readonly failed = signal(false);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly destroyRef = inject(DestroyRef);

  ngAfterViewInit(): void {
    const canvas = this.canvas().nativeElement;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) {
      this.failed.set(true);
      return;
    }

    const compiled = {
      base: createProgram(gl, BASE),
      drop: createProgram(gl, DROP),
      step: createProgram(gl, STEP),
      display: createProgram(gl, DISPLAY),
    };
    if (Object.values(compiled).some((p) => !p)) {
      this.failed.set(true);
      return;
    }
    const P = compiled as Record<keyof typeof compiled, Program>;

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const createFbo = (w: number, h: number): Fbo => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      const fb = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return { tex, fb, w, h };
    };
    const deleteFbo = (f: Fbo) => {
      gl.deleteTexture(f.tex);
      gl.deleteFramebuffer(f.fb);
    };

    const blit = (target: Fbo | null) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
      gl.viewport(0, 0, target ? target.w : gl.drawingBufferWidth, target ? target.h : gl.drawingBufferHeight);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const tex = (unit: number, t: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      return unit;
    };

    // Due buffer per le onde (si scambiano a ogni passo) e uno per il dipinto
    let waveA: Fbo | null = null;
    let waveB: Fbo | null = null;
    let base: Fbo | null = null;
    let aspect = 1;
    let time = Math.random() * 100;
    const colors = [
      [0.55, 0.48, 1],
      [1, 0.37, 0.64],
      [0.18, 0.77, 0.83],
    ];

    const drawBase = () => {
      if (!base) return;
      const p = P.base;
      gl.useProgram(p.program);
      gl.uniform3f(p.u['uC1'], colors[0][0], colors[0][1], colors[0][2]);
      gl.uniform3f(p.u['uC2'], colors[1][0], colors[1][1], colors[1][2]);
      gl.uniform3f(p.u['uC3'], colors[2][0], colors[2][1], colors[2][2]);
      gl.uniform1f(p.u['uTime'], time);
      gl.uniform1f(p.u['uAspect'], aspect);
      blit(base);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr * 0.75);
      canvas.height = Math.round(rect.height * dpr * 0.75);
      aspect = rect.width / rect.height;
      for (const f of [waveA, waveB, base]) if (f) deleteFbo(f);
      const waveW = Math.round(Math.min(rect.width, 1600) * 0.4);
      const baseW = Math.round(Math.min(rect.width, 1600) * 0.6);
      waveA = createFbo(waveW, Math.round(waveW / aspect));
      waveB = createFbo(waveW, Math.round(waveW / aspect));
      base = createFbo(baseW, Math.round(baseW / aspect));
      drawBase();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    const drop = (ax: number, ay: number, bx: number, by: number, radius: number, strength: number) => {
      if (!waveA || !waveB) return;
      gl.useProgram(P.drop.program);
      gl.uniform1i(P.drop.u['uWave'], tex(0, waveA.tex));
      gl.uniform2f(P.drop.u['uA'], ax, ay);
      gl.uniform2f(P.drop.u['uB'], bx, by);
      gl.uniform1f(P.drop.u['uRadius'], radius);
      gl.uniform1f(P.drop.u['uStrength'], strength);
      gl.uniform1f(P.drop.u['uAspect'], aspect);
      blit(waveB);
      [waveA, waveB] = [waveB, waveA];
    };

    // Percorso del cursore tra un frame e l'altro
    const pointer = { x: 0, y: 0, px: 0, py: 0, inside: false, moved: false };
    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = 1 - (e.clientY - rect.top) / rect.height;
      const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      if (inside && !pointer.inside) {
        pointer.px = x;
        pointer.py = y;
      }
      pointer.inside = inside;
      pointer.x = x;
      pointer.y = y;
      pointer.moved = true;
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
    let last = performance.now();
    let lastBeatDrop = 0;
    let tick = 0;
    let frame = 0;
    let beat = 0;

    const loop = (now: number) => {
      frame = 0;
      if (!waveA || !waveB || !base) {
        frame = requestAnimationFrame(loop);
        return;
      }
      if (!visible || document.hidden) return;
      frame = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;

      if (tick % 10 === 0) {
        const style = getComputedStyle(root);
        for (let i = 0; i < 3; i++) {
          const c = parseColor(style.getPropertyValue(`--amb-${i + 1}`));
          if (c) colors[i] = c;
        }
        beat = parseFloat(style.getPropertyValue('--beat')) || 0;
      }
      if (!reduceMotion) time += dt * (1 + beat);
      if (tick++ % 3 === 0) drawBase();

      // 1) Il cursore "tocca" l'acqua lungo il percorso: più veloce, più forte
      if (pointer.moved && pointer.inside && dt > 0) {
        const dx = pointer.x - pointer.px;
        const dy = pointer.y - pointer.py;
        const speed = Math.hypot(dx * aspect, dy) / dt;
        if (speed > 0.001) drop(pointer.px, pointer.py, pointer.x, pointer.y, 0.016, Math.min(0.25 + speed * 0.6, 1.4));
      }
      pointer.px = pointer.x;
      pointer.py = pointer.y;
      pointer.moved = false;

      // 2) Con la musica, i colpi di basso fanno cadere qualche goccia
      if (beat > 0.45 && now - lastBeatDrop > 380 && !reduceMotion) {
        lastBeatDrop = now;
        const x = Math.random();
        const y = Math.random();
        drop(x, y, x, y, 0.022, beat * 1.6);
      }

      // 3) Propagazione delle onde (due passi per frame: onde più rapide)
      for (let i = 0; i < 2; i++) {
        gl.useProgram(P.step.program);
        gl.uniform1i(P.step.u['uWave'], tex(0, waveA.tex));
        gl.uniform2f(P.step.u['uTexel'], 1 / waveA.w, 1 / waveA.h);
        gl.uniform1f(P.step.u['uDamping'], 0.986);
        blit(waveB);
        [waveA, waveB] = [waveB, waveA];
      }

      // 4) Il dipinto visto attraverso l'acqua
      gl.useProgram(P.display.program);
      gl.uniform1i(P.display.u['uWave'], tex(0, waveA.tex));
      gl.uniform1i(P.display.u['uBase'], tex(1, base.tex));
      gl.uniform2f(P.display.u['uTexel'], 1 / waveA.w, 1 / waveA.h);
      gl.uniform1f(P.display.u['uDark'], root.dataset['theme'] === 'dark' ? 1 : 0);
      gl.uniform1f(P.display.u['uBeat'], beat);
      blit(null);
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
      for (const f of [waveA, waveB, base]) if (f) deleteFbo(f);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    });
  }
}

function parseColor(value: string): number[] | null {
  const match = value.match(/rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  return match ? [Number(match[1]) / 255, Number(match[2]) / 255, Number(match[3]) / 255] : null;
}

function createProgram(gl: WebGL2RenderingContext, fragment: string): Program | null {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn('Ripple shader:', gl.getShaderInfoLog(shader));
      return null;
    }
    return shader;
  };
  const vs = compile(gl.VERTEX_SHADER, VERTEX);
  const fs = compile(gl.FRAGMENT_SHADER, fragment);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 0, 'aPos');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Ripple program:', gl.getProgramInfoLog(program));
    return null;
  }
  const u: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(program, i)?.name;
    if (name) u[name] = gl.getUniformLocation(program, name);
  }
  return { program, u };
}
