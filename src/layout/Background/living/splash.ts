import type { Colour, Scene } from "./scenes";

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  floor: number;
  fill: string;
  ink: string | null;
  line: number;
}

const STEP = 1 / 12;
const css = (c: Colour) => `rgb(${c.map((v) => Math.round(v * 255)).join(" ")})`;

/** Drops thrown up where the water is clicked, held for a few frames each like
 *  the hand-drawn kind. Lives in its own canvas only while they fall. */
export class Splash {
  private drops: Drop[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private timer = 0;

  constructor(private readonly host: HTMLElement) {}

  throw(x: number, y: number, { paint, swell = 1 }: Scene): void {
    if (!paint) return;
    const count = Math.round(6 + swell * 3);
    for (let i = 0; i < count; i++) {
      const side = (i / (count - 1)) * 2 - 1;
      this.drops.push({
        x,
        y,
        floor: y + 6 + Math.random() * 12,
        r: (2.5 + Math.random() * 3.5) * (0.7 + swell * 0.4),
        vx: (side * 95 + (Math.random() - 0.5) * 40) * (0.6 + swell * 0.4),
        vy:
          -(150 + (1 - side * side) * 170 + Math.random() * 60) *
          (0.55 + swell * 0.32),
        fill: css(paint.crest),
        ink: paint.ink ? css(paint.ink) : null,
        line: Math.max(1, (paint.line ?? 0) * 0.8),
      });
    }
    if (this.timer) return;
    this.timer = window.setInterval(this.tick, STEP * 1000);
    this.tick();
  }

  private tick = (): void => {
    for (const p of this.drops) {
      p.vy += 900 * STEP;
      p.x += p.vx * STEP;
      p.y += p.vy * STEP;
    }
    this.drops = this.drops.filter((p) => p.y < p.floor || p.vy < 0);
    if (!this.drops.length) return this.dispose();

    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (!this.canvas) {
      this.canvas = document.createElement("canvas");
      this.canvas.className = "living-background is-ready";
      this.host.appendChild(this.canvas);
    }
    this.canvas.width = this.host.clientWidth * ratio;
    this.canvas.height = this.host.clientHeight * ratio;
    const g = this.canvas.getContext("2d");
    if (!g) return;
    g.scale(ratio, ratio);
    for (const p of this.drops) {
      const tail = p.r * 1.7 * (1 + Math.min(Math.hypot(p.vx, p.vy) / 420, 1.1));
      g.save();
      g.translate(p.x, p.y);
      g.rotate(Math.atan2(p.vy, p.vx) - Math.PI / 2);
      g.beginPath();
      g.moveTo(0, -tail);
      g.bezierCurveTo(p.r * 0.5, -p.r * 0.7, p.r, -p.r * 0.3, p.r, p.r * 0.2);
      g.arc(0, p.r * 0.2, p.r, 0, Math.PI);
      g.bezierCurveTo(-p.r, -p.r * 0.3, -p.r * 0.5, -p.r * 0.7, 0, -tail);
      g.globalAlpha = p.ink ? 1 : 0.8;
      g.fillStyle = p.fill;
      g.fill();
      if (p.ink) {
        g.strokeStyle = p.ink;
        g.lineWidth = p.line;
        g.lineJoin = "round";
        g.stroke();
      }
      g.restore();
    }
  };

  dispose(): void {
    window.clearInterval(this.timer);
    this.timer = 0;
    this.drops = [];
    this.canvas?.remove();
    this.canvas = null;
  }
}
