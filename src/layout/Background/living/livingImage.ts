import { liftEyes, type LivingEye } from "./eyes";
import {
  HEIGHT,
  SCENES,
  WIDTH,
  type Point,
  type Scene,
  type Shape,
} from "./scenes";
import { FIELD, FRAG, RIPPLE, SPRING, VERT, WAVE, WIND } from "./shaders";
import { Splash } from "./splash";
import type { LivingId } from "../../../config/livingBackgrounds";

type GL = WebGL2RenderingContext;

/** Wave steps per drawn frame of water: twelve drawings a second. */
const HOLD = 5;
/** How long after the cursor last moved the picture drops to a slower pace. */
const LIVELY_MS = 5000;
const REST_FRAME_MS = 50;

interface Program {
  program: WebGLProgram;
  at: (name: string) => WebGLUniformLocation | null;
}

const compile = (gl: GL, source: string): Program => {
  const program = gl.createProgram()!;
  for (const [type, text] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, source],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "a");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program) ?? "Shader did not link");
  const known = new Map<string, WebGLUniformLocation | null>();
  return {
    program,
    at: (name) => {
      if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
      return known.get(name)!;
    },
  };
};

const texture = (
  gl: GL,
  source: TexImageSource | [number, number],
): WebGLTexture => {
  const made = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, made);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (Array.isArray(source))
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA16F,
      source[0],
      source[1],
      0,
      gl.RGBA,
      gl.HALF_FLOAT,
      null,
    );
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  return made;
};

/** A field that is stepped from one texture into the other. */
class Simulation {
  private sides: { texture: WebGLTexture; buffer: WebGLFramebuffer }[];
  constructor(
    private readonly gl: GL,
    private readonly size: [number, number],
    private readonly rule: Program,
  ) {
    this.sides = [0, 1].map(() => {
      const side = { texture: texture(gl, size), buffer: gl.createFramebuffer()! };
      gl.bindFramebuffer(gl.FRAMEBUFFER, side.buffer);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        side.texture,
        0,
      );
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return side;
    });
  }
  get now(): WebGLTexture {
    return this.sides[0].texture;
  }
  step(set: (at: Program["at"]) => void): void {
    const { gl, rule, size } = this;
    gl.useProgram(rule.program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sides[1].buffer);
    gl.viewport(0, 0, size[0], size[1]);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.now);
    gl.uniform1i(rule.at("s"), 0);
    gl.uniform2f(rule.at("px"), 1 / size[0], 1 / size[1]);
    gl.uniform4f(rule.at("fit"), 0, 0, 1, 1);
    gl.uniform1f(rule.at("flip"), 0);
    set(rule.at);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.sides.reverse();
  }
}

/** Fills shapes, cuts others out of them, and feathers the edge. */
const paint = (shapes: Shape[], keep: Point[][], feather: number): ImageData => {
  const layer = () => {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH / 2;
    canvas.height = HEIGHT / 2;
    return { canvas, g: canvas.getContext("2d", { willReadFrequently: true })! };
  };
  const hard = layer();
  const fill = (points: Point[], style: string) => {
    hard.g.beginPath();
    for (const [x, y] of points) hard.g.lineTo(x / 2, y / 2);
    hard.g.closePath();
    hard.g.fillStyle = style;
    hard.g.fill();
  };
  hard.g.fillRect(0, 0, WIDTH, HEIGHT);
  for (const { points, strength = 1 } of shapes) {
    const v = Math.round(strength * 255);
    fill(points, `rgb(${v} ${v} ${v})`);
  }
  for (const points of keep) fill(points, "#000");
  const { canvas, g } = layer();
  g.filter = `blur(${feather / 2}px)`;
  // Bleed past the frame so the blur does not fade the picture's own border.
  g.drawImage(
    hard.canvas,
    -feather,
    -feather,
    canvas.width + feather * 2,
    canvas.height + feather * 2,
  );
  g.drawImage(hard.canvas, 0, 0);
  return g.getImageData(0, 0, canvas.width, canvas.height);
};

// Clicks count when they land on the page behind the widgets. The film info is
// a few short lines in a wide box, so the empty part of that counts too, unless
// it is being moved.
const BEHIND =
  "html, body, #root, .App, .background, .background-content, .background-filter, .info-container, .info-item";
const MOVING = ".show-widget-outline, .widget.edit-mode";

export class LivingImage {
  private readonly draw: Program;
  private readonly splash: Splash;
  private readonly resize: ResizeObserver;
  private readonly still: WebGLTexture;
  private readonly pupils: WebGLTexture;
  private readonly mask: WebGLTexture;
  private readonly water: ImageData;
  private readonly air: { wind: Simulation; spring: Simulation } | null;
  private readonly waves: Simulation | null;
  private readonly blank: WebGLTexture;
  private readonly plane: [number, number, number, number];
  private readonly speed: [number, number];
  private readonly restless: boolean;

  private pointer = { x: 0.5, y: 0.5, seen: false, clicked: false };
  private last = { x: 0.5, y: 0.5 };
  private look = { x: 0, y: 0 };
  private queued: ((at: Program["at"]) => void)[] = [];
  private stone = 999;
  private beat = 0;
  private raf = 0;
  private time = 0;
  private debt = 0;
  private drawnAt = 0;
  private stirredAt = -Infinity;

  static async open(
    canvas: HTMLCanvasElement,
    id: LivingId,
    file: string,
  ): Promise<LivingImage> {
    const gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
    });
    if (
      !gl ||
      !(
        gl.getExtension("EXT_color_buffer_float") ||
        gl.getExtension("EXT_color_buffer_half_float")
      )
    )
      throw new Error("This browser cannot run living backgrounds");
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = file;
    await img.decode();
    const scene = SCENES[id];
    const lifted = scene.eyes ? await liftEyes(img, scene.eyes) : null;
    return new LivingImage(
      canvas,
      gl,
      scene,
      lifted?.plate ?? img,
      lifted?.pupils ?? null,
      lifted?.eyes ?? [],
    );
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly gl: GL,
    private readonly scene: Scene,
    still: TexImageSource,
    pupils: ImageData | null,
    private readonly eyes: LivingEye[],
  ) {
    this.draw = compile(gl, FRAG);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    this.blank = texture(gl, new ImageData(1, 1));
    this.still = texture(gl, still);
    this.pupils = pupils ? texture(gl, pupils) : this.blank;
    const { water, waterKeep = [], float, steam } = scene;
    this.water = water ? paint(water, waterKeep, 5) : new ImageData(1, 1);
    if (float) {
      const floating = paint(float, [], 14).data;
      for (let i = 0; i < floating.length; i += 4)
        this.water.data[i + 1] = floating[i];
    } else
      for (let i = 0; i < this.water.data.length; i += 4) this.water.data[i + 1] = 0;
    this.mask = texture(gl, this.water);

    // How far away each row of the picture is, and how fast waves may travel
    // before the simulation turns unstable.
    const { near, squash } = scene.tilt ?? { near: 0.6, squash: 0.35 };
    const horizon = (scene.horizon ?? 0) / HEIGHT;
    const far = (1 + near) / near;
    const depth = ((1 + near) * (1 - horizon) * HEIGHT) / (WIDTH * squash);
    this.plane = [horizon, near, depth, far];
    const dx = far / WAVE[0];
    const dz = ((far - 1) * depth) / WAVE[1];
    const pace = Math.min(
      0.0014 * Math.sqrt(scene.swell ?? 1),
      Math.sqrt(0.85 / (1 / dx ** 2 + 1 / dz ** 2)),
    );
    this.speed = [(pace / dx) ** 2, (pace / dz) ** 2];

    this.air =
      steam || float
        ? {
            wind: new Simulation(gl, FIELD, compile(gl, WIND)),
            spring: new Simulation(gl, FIELD, compile(gl, SPRING)),
          }
        : null;
    this.waves = water ? new Simulation(gl, WAVE, compile(gl, RIPPLE)) : null;
    this.restless = !!(water || float || steam);

    this.splash = new Splash(canvas.parentElement ?? document.body);
    this.resize = new ResizeObserver(() => {
      this.drawnAt = 0;
      this.render();
    });
    this.resize.observe(canvas);
    window.addEventListener("pointermove", this.onMove, { passive: true });
    window.addEventListener("pointerdown", this.onDown, { passive: true });
    this.render();
    this.wake();
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.resize.disconnect();
    this.splash.dispose();
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerdown", this.onDown);
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  /** The part of the still on screen, as `background-size: cover` crops it. */
  private fit(): [number, number, number, number] {
    const { clientWidth: cw, clientHeight: ch } = this.canvas;
    const scale = Math.max(cw / WIDTH, ch / HEIGHT) || 1;
    const w = cw / (WIDTH * scale);
    const h = ch / (HEIGHT * scale);
    return [(1 - w) / 2, (1 - h) / 2, w, h];
  }

  private point(e: PointerEvent): DOMRect {
    const box = this.canvas.getBoundingClientRect();
    const [x, y, w, h] = this.fit();
    this.pointer.x = x + ((e.clientX - box.left) / (box.width || 1)) * w;
    this.pointer.y = y + ((e.clientY - box.top) / (box.height || 1)) * h;
    if (!this.pointer.seen) {
      this.pointer.seen = true;
      this.last = { x: this.pointer.x, y: this.pointer.y };
    }
    for (const eye of this.eyes)
      eye.lookAt(this.pointer.x * WIDTH, this.pointer.y * HEIGHT);
    this.stirredAt = performance.now();
    this.wake();
    return box;
  }

  private onMove = (e: PointerEvent): void => {
    this.point(e);
  };

  private onDown = (e: PointerEvent): void => {
    const { target } = e;
    if (e.button !== 0 || !(target instanceof Element)) return;
    if (!target.matches(BEHIND) || target.closest(MOVING)) return;
    const box = this.point(e);
    this.pointer.clicked = true;
    const { width, height, data } = this.water;
    const column = Math.floor(this.pointer.x * width);
    const row = Math.floor(this.pointer.y * height);
    if (data[(row * width + column) * 4] > 128)
      this.splash.throw(
        ((e.clientX - box.left) / box.width) * this.canvas.clientWidth,
        ((e.clientY - box.top) / box.height) * this.canvas.clientHeight,
        this.scene,
      );
  };

  private wake(): void {
    if (this.raf) return;
    this.drawnAt = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  // Eyes stop the loop once they have settled. Water and steam keep going, but
  // slowly while nobody is touching them.
  private loop = (now: number): void => {
    this.raf = requestAnimationFrame(this.loop);
    const lively = now - this.stirredAt < LIVELY_MS;
    const elapsed = now - this.drawnAt;
    if (!lively && elapsed < REST_FRAME_MS - 2) return;
    this.drawnAt = now;
    const dt = Math.max(0, Math.min(elapsed / 1000, 0.07));
    this.debt += dt;
    this.time += dt;
    const steps = Math.min(Math.floor(this.debt * 60 + 0.001), 4);
    if (!steps) return;
    this.debt = Math.min(this.debt - steps / 60, 1 / 60);
    this.simulate(steps);
    this.render();
    if (this.restless) return;
    if (
      this.eyes.every(
        (eye) => Math.abs(eye.toX - eye.dx) + Math.abs(eye.toY - eye.dy) < 0.05,
      )
    ) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
    }
  };

  private simulate(steps: number): void {
    const { gl, pointer: p, last } = this;
    const ratio = WIDTH / HEIGHT;
    const vx = p.x - last.x;
    const vy = p.y - last.y;
    const speed = Math.hypot(vx * ratio, vy);
    const pace = speed / steps;
    const swell = this.scene.swell ?? 1;
    // Bigger waves also run faster: two steps a frame, since one is at its limit.
    const laps = swell > 1 ? 2 : 1;
    const flutter = this.scene.paint?.tint ? 0.95 : 0.42;
    for (let i = 0; i < steps; i++) {
      const from: Point = [last.x + (vx * i) / steps, last.y + (vy * i) / steps];
      const to: Point = [
        last.x + (vx * (i + 1)) / steps,
        last.y + (vy * (i + 1)) / steps,
      ];
      const clicked = i === 0 && p.clicked;
      if (this.air) {
        const { wind, spring } = this.air;
        const gust =
          pace > 1e-5 ? (Math.min(1, pace / 0.012) ** 0.6 * 0.17) / speed : 0;
        wind.step((at) => {
          gl.uniform2f(at("from"), ...from);
          gl.uniform2f(at("to"), ...to);
          gl.uniform2f(at("push"), gust * vx * ratio, gust * vy);
          gl.uniform1f(at("burst"), clicked ? 1 : 0);
        });
        spring.step((at) => {
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, wind.now);
          gl.uniform1i(at("wind"), 1);
        });
      }
      const { waves } = this;
      if (!waves) continue;
      // A dropped stone bobs, which is what sends out several rings, not one.
      if (clicked) this.stone = 0;
      for (let lap = 0; lap < laps; lap++) {
        const n = ++this.stone;
        const beat = ++this.beat;
        this.queued.push((at) => {
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, this.mask);
          gl.uniform1i(at("mask"), 1);
          gl.uniform2f(at("from"), ...from);
          gl.uniform2f(at("to"), ...to);
          gl.uniform4f(at("plane"), ...this.plane);
          gl.uniform2f(at("k"), ...this.speed);
          gl.uniform1f(
            at("amp"),
            Math.min(pace * 16, 0.085) * swell * Math.sin((beat * flutter) / swell),
          );
          gl.uniform1f(
            at("drop"),
            n < 70 * swell
              ? 0.13 * swell * Math.sin((n * 0.36) / swell) * Math.exp(-n / (22 * swell))
              : 0,
          );
          gl.uniform1f(at("swell"), swell);
        });
      }
      if (this.queued.length >= HOLD * laps)
        for (const set of this.queued.splice(0)) waves.step(set);
    }
    this.last = { x: p.x, y: p.y };
    p.clicked = false;

    const ease = 1 - 0.9 ** steps;
    if (p.seen) {
      this.look.x += (p.x * 2 - 1 - this.look.x) * ease * 0.6;
      this.look.y += (p.y * 2 - 1 - this.look.y) * ease * 0.6;
    }
    // Neighbouring eyes turn at slightly different speeds.
    this.eyes.forEach((eye, i) => {
      const lag = Math.min(ease * (1.1 + (i % 4) * 0.25), 1);
      eye.dx += (eye.toX - eye.dx) * lag;
      eye.dy += (eye.toY - eye.dy) * lag;
    });
  }

  private render(): void {
    const { gl, canvas, scene } = this;
    const { at, program } = this.draw;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(program);
    const bind = (unit: number, name: string, tex: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(at(name), unit);
    };
    bind(0, "img", this.still);
    bind(1, "pupils", this.pupils);
    bind(2, "mask", this.mask);
    bind(3, "spring", this.air?.spring.now ?? this.blank);
    bind(4, "ripple", this.waves?.now ?? this.blank);
    gl.uniform4f(at("fit"), ...this.fit());
    gl.uniform1f(at("flip"), 1);
    gl.uniform1f(at("t"), this.time);
    gl.uniform4f(at("plane"), ...this.plane);
    gl.uniform1f(at("swell"), scene.swell ?? 1);
    gl.uniform2f(at("rides"), ...(scene.rides ?? [0, 0]));
    gl.uniform1f(at("floatMove"), scene.floatMove ?? 0);
    gl.uniform1f(at("steam"), scene.steam ?? 0);
    gl.uniform2f(at("look"), this.look.x, this.look.y);
    gl.uniform1f(at("idle"), scene.idle ?? 0);
    if (scene.paint) {
      const { crest, trough, ink, line, tint, rim } = scene.paint;
      gl.uniform3f(at("crestInk"), ...crest);
      gl.uniform3f(at("troughInk"), ...trough);
      gl.uniform3f(at("lineInk"), ...(ink ?? trough));
      gl.uniform3f(at("tint"), ...(tint ?? crest));
      gl.uniform1f(at("line"), line ?? 0);
      gl.uniform1f(at("soft"), tint ? 1 : 0);
      gl.uniform1f(at("rim"), rim ?? 0);
    }
    gl.uniform1i(at("eyes"), this.eyes.length);
    if (this.eyes.length) {
      gl.uniform4fv(
        at("pupil"),
        this.eyes.flatMap((e) => [e.x, e.y, e.dx, e.dy]),
      );
      gl.uniform3fv(
        at("size"),
        this.eyes.flatMap((e) => [e.rx, e.ry, e.span]),
      );
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
