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
 * "Fango" interattivo: una piccola simulazione fisica sulla scheda grafica.
 *
 * - Il colore (dye) è un dipinto liquido nei colori ambientali del brano.
 * - Il cursore, come un dito, imprime velocità lungo il suo percorso (splat).
 * - Il colore viene trasportato da quella velocità (advection): il fango si sposta e si mescola.
 * - La velocità si smorza in fretta (fluido molto viscoso), il solco resta lucido ("bagnato")
 *   per qualche secondo e il dipinto si riassesta lentamente.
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

// Dipinto di base: rumore frattale deformato su sé stesso nei tre colori ambientali
const BASE = `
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
vec3 baseColor(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(uAspect, 1.0) * 1.3;
  float t = uTime * 0.025;
  vec2 q = vec2(fbm(p * 0.9 + vec2(0.0, t)), fbm(p * 0.9 + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 2.6 * q + vec2(1.7, 9.2) + t * 0.8), fbm(p + 2.6 * q + vec2(8.3, 2.8) - t * 0.7));
  float f = fbm(p + 2.8 * r);
  vec3 c = mix(uC1, uC2, smoothstep(0.25, 0.75, f * f * 2.0));
  c = mix(c, uC3, smoothstep(0.45, 0.95, length(q)));
  // Venature e grana fine: rendono visibile ogni spostamento del fango
  float veins = fbm(p * 7.0 + 4.0 * r);
  float grain = fbm(p * 11.0 + 3.0 * q);
  c *= 0.66 + 0.5 * smoothstep(0.25, 0.8, veins) + 0.08 * (grain - 0.5);
  c = mix(c, vec3(dot(c, vec3(0.33))), -0.25);
  return c;
}
`;

const INIT = HEADER + BASE + `
void main() { o = vec4(baseColor(vUv), 1.0); }`;

// Aggiunge velocità (xy) e "bagnato" (z) lungo il segmento percorso dal cursore
const SPLAT = HEADER + `
uniform sampler2D uTarget;
uniform vec2 uA;
uniform vec2 uB;
uniform float uRadius;
uniform vec3 uValue;
uniform float uPush;
uniform float uAspect;
void main() {
  vec2 s = vec2(uAspect, 1.0);
  vec2 p = vUv * s;
  vec2 a = uA * s;
  vec2 ab = uB * s - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  vec2 off = p - a - ab * h;
  float d = length(off);
  float k = exp(-d * d / (uRadius * uRadius));
  // Il dito spinge il fango fuori dal solco: componente perpendicolare al percorso
  vec2 side = d > 1e-5 ? off / d : vec2(0.0);
  float ring = k * smoothstep(0.0, uRadius * 0.6, d);
  vec2 push = side * ring * uPush / vec2(uAspect, 1.0);
  vec4 v = texture(uTarget, vUv) + vec4(uValue.xy * k + push, uValue.z * k, 0.0);
  v.z = min(v.z, 1.0);
  o = v;
}`;

const ADVECT_VELOCITY = HEADER + `
uniform sampler2D uVel;
uniform float uDt;
uniform float uDissipation;
uniform float uWetDecay;
void main() {
  vec2 v = texture(uVel, vUv).xy;
  vec4 a = texture(uVel, vUv - uDt * v);
  o = vec4(a.xy * uDissipation, a.z * uWetDecay, 1.0);
}`;

const ADVECT_DYE = HEADER + BASE + `
uniform sampler2D uDye;
uniform sampler2D uVel;
uniform float uDt;
uniform float uRelax;
void main() {
  vec2 v = texture(uVel, vUv).xy;
  vec3 c = texture(uDye, vUv - uDt * v).rgb;
  o = vec4(mix(c, baseColor(vUv), uRelax), 1.0);
}`;

// Resa finale: rilievo dal colore, luce, riflessi e solco più scuro e lucido dove è bagnato
const DISPLAY = HEADER + `
uniform sampler2D uDye;
uniform sampler2D uVel;
uniform vec2 uTexel;
uniform float uDark;
uniform float uBeat;
float lum(vec2 uv) {
  return dot(texture(uDye, uv).rgb, vec3(0.3, 0.59, 0.11)) * 0.6 - texture(uVel, uv).z * 0.35;
}
void main() {
  vec3 c = texture(uDye, vUv).rgb;
  float wet = texture(uVel, vUv).z;
  float hL = lum(vUv - vec2(uTexel.x, 0.0));
  float hR = lum(vUv + vec2(uTexel.x, 0.0));
  float hD = lum(vUv - vec2(0.0, uTexel.y));
  float hU = lum(vUv + vec2(0.0, uTexel.y));
  vec3 n = normalize(vec3((hL - hR) * 9.0, (hD - hU) * 9.0, 1.0));
  vec3 l = normalize(vec3(-0.45, 0.6, 0.75));
  float diff = 0.8 + 0.3 * dot(n, l);
  float spec = pow(max(dot(reflect(-l, n), vec3(0.0, 0.0, 1.0)), 0.0), 30.0);
  c = c * diff * (1.0 - wet * 0.14) + spec * (0.3 + wet * 1.1 + uBeat * 0.4);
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
  selector: 'app-mud',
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
export class Mud implements AfterViewInit {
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

    const programs = {
      init: createProgram(gl, INIT),
      splat: createProgram(gl, SPLAT),
      advectVelocity: createProgram(gl, ADVECT_VELOCITY),
      advectDye: createProgram(gl, ADVECT_DYE),
      display: createProgram(gl, DISPLAY),
    };
    if (Object.values(programs).some((p) => !p)) {
      this.failed.set(true);
      return;
    }
    const P = programs as Record<keyof typeof programs, Program>;

    // Triangolo che copre tutto lo schermo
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
    const createDouble = (w: number, h: number) => {
      let read = createFbo(w, h);
      let write = createFbo(w, h);
      return {
        get read() {
          return read;
        },
        get write() {
          return write;
        },
        swap() {
          [read, write] = [write, read];
        },
        dispose() {
          deleteFbo(read);
          deleteFbo(write);
        },
      };
    };
    type DoubleFbo = ReturnType<typeof createDouble>;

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

    let dye: DoubleFbo | null = null;
    let velocity: DoubleFbo | null = null;
    let aspect = 1;
    let time = Math.random() * 100;
    const colors = [
      [0.55, 0.48, 1],
      [1, 0.37, 0.64],
      [0.18, 0.77, 0.83],
    ];

    const setBase = (p: Program) => {
      gl.uniform3f(p.u['uC1'], colors[0][0], colors[0][1], colors[0][2]);
      gl.uniform3f(p.u['uC2'], colors[1][0], colors[1][1], colors[1][2]);
      gl.uniform3f(p.u['uC3'], colors[2][0], colors[2][1], colors[2][2]);
      gl.uniform1f(p.u['uTime'], time);
      gl.uniform1f(p.u['uAspect'], aspect);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr * 0.75);
      canvas.height = Math.round(rect.height * dpr * 0.75);
      aspect = rect.width / rect.height;
      const dyeW = Math.min(1280, Math.round(rect.width * 0.6));
      const velW = Math.round(rect.width * 0.22);
      dye?.dispose();
      velocity?.dispose();
      dye = createDouble(dyeW, Math.round(dyeW / aspect));
      velocity = createDouble(velW, Math.round(velW / aspect));
      // Dipinto iniziale
      gl.useProgram(P.init.program);
      setBase(P.init);
      blit(dye.read);
      blit(dye.write);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);

    // Percorso del "dito": dall'ultimo punto del frame precedente a quello attuale
    const pointer = { x: 0, y: 0, px: 0, py: 0, inside: false, moved: false, fresh: true };
    const onPointer = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = 1 - (e.clientY - rect.top) / rect.height;
      const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      if (inside && (!pointer.inside || pointer.fresh)) {
        pointer.px = x;
        pointer.py = y;
        pointer.fresh = false;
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
    let tick = 0;
    let frame = 0;
    let beat = 0;

    const loop = (now: number) => {
      frame = 0;
      if (!visible || document.hidden || !dye || !velocity) {
        if (dye && velocity) return;
        frame = requestAnimationFrame(loop);
        return;
      }
      frame = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;

      if (tick++ % 10 === 0) {
        const style = getComputedStyle(root);
        for (let i = 0; i < 3; i++) {
          const c = parseColor(style.getPropertyValue(`--amb-${i + 1}`));
          if (c) colors[i] = c;
        }
        beat = parseFloat(style.getPropertyValue('--beat')) || 0;
      }
      if (!reduceMotion) time += dt * (1 + beat * 1.5);

      // 1) Il dito imprime velocità e "bagnato" lungo il percorso
      if (pointer.moved && pointer.inside && dt > 0) {
        const dx = pointer.x - pointer.px;
        const dy = pointer.y - pointer.py;
        if (dx || dy) {
          gl.useProgram(P.splat.program);
          gl.uniform1i(P.splat.u['uTarget'], tex(0, velocity.read.tex));
          gl.uniform2f(P.splat.u['uA'], pointer.px, pointer.py);
          gl.uniform2f(P.splat.u['uB'], pointer.x, pointer.y);
          gl.uniform1f(P.splat.u['uRadius'], 0.05);
          gl.uniform1f(P.splat.u['uAspect'], aspect);
          const speed = Math.min(Math.hypot(dx * aspect, dy) / dt, 3);
          gl.uniform3f(P.splat.u['uValue'], (dx / dt) * 0.45, (dy / dt) * 0.45, 0.7);
          gl.uniform1f(P.splat.u['uPush'], speed * 0.35);
          blit(velocity.write);
          velocity.swap();
        }
      }
      pointer.px = pointer.x;
      pointer.py = pointer.y;
      pointer.moved = false;

      // 2) La velocità si trasporta e si smorza in fretta (fluido viscoso)
      gl.useProgram(P.advectVelocity.program);
      gl.uniform1i(P.advectVelocity.u['uVel'], tex(0, velocity.read.tex));
      gl.uniform1f(P.advectVelocity.u['uDt'], dt);
      gl.uniform1f(P.advectVelocity.u['uDissipation'], 0.86);
      gl.uniform1f(P.advectVelocity.u['uWetDecay'], 0.992);
      blit(velocity.write);
      velocity.swap();

      // 3) Il colore viene trascinato e si mescola; lentamente torna al dipinto di base
      gl.useProgram(P.advectDye.program);
      setBase(P.advectDye);
      gl.uniform1i(P.advectDye.u['uDye'], tex(0, dye.read.tex));
      gl.uniform1i(P.advectDye.u['uVel'], tex(1, velocity.read.tex));
      gl.uniform1f(P.advectDye.u['uDt'], dt);
      gl.uniform1f(P.advectDye.u['uRelax'], 0.0015);
      blit(dye.write);
      dye.swap();

      // 4) Resa con luce e riflessi
      gl.useProgram(P.display.program);
      gl.uniform1i(P.display.u['uDye'], tex(0, dye.read.tex));
      gl.uniform1i(P.display.u['uVel'], tex(1, velocity.read.tex));
      gl.uniform2f(P.display.u['uTexel'], 1.5 / dye.read.w, 1.5 / dye.read.h);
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
      dye?.dispose();
      velocity?.dispose();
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
      console.warn('Mud shader:', gl.getShaderInfoLog(shader));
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
    console.warn('Mud program:', gl.getProgramInfoLog(program));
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
