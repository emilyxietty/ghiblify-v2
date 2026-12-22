import { HEIGHT, WIDTH, type Eye, type Point } from "./scenes";

// A recipe only points at each eye. From there: measure the pupil, flood the
// white around it to learn the eye's shape, lift the pupil out as a cut-out
// with a clean edge, and paint the white in behind it. Ink that belongs to the
// outline is never touched, however close the pupil sits to it.

type Pixels = Uint8ClampedArray;

/** One flag per pixel of a window around the eye. */
class Region {
  readonly flags: Uint8Array;
  constructor(
    readonly left: number,
    readonly top: number,
    readonly width: number,
    readonly height: number,
  ) {
    this.flags = new Uint8Array(width * height);
  }
  index(x: number, y: number): number {
    const column = x - this.left;
    const row = y - this.top;
    return column < 0 || row < 0 || column >= this.width || row >= this.height
      ? -1
      : row * this.width + column;
  }
  has(x: number, y: number): boolean {
    const i = this.index(x, y);
    return i >= 0 && this.flags[i] === 1;
  }
  each(visit: (x: number, y: number, i: number) => void): void {
    for (let i = 0; i < this.flags.length; i++)
      if (this.flags[i])
        visit(this.left + (i % this.width), this.top + Math.floor(i / this.width), i);
  }
  like(): Region {
    return new Region(this.left, this.top, this.width, this.height);
  }
  /** Fills outwards from (x, y) over connected pixels that pass. */
  flood(x: number, y: number, passes: (x: number, y: number) => boolean): this {
    const first = this.index(x, y);
    if (first < 0) return this;
    this.flags[first] = 1;
    const todo = [first];
    while (todo.length) {
      const i = todo.pop()!;
      const px = this.left + (i % this.width);
      const py = this.top + Math.floor(i / this.width);
      for (let side = 0; side < 4; side++) {
        const nx = px + (side === 0 ? 1 : side === 1 ? -1 : 0);
        const ny = py + (side === 2 ? 1 : side === 3 ? -1 : 0);
        const next = this.index(nx, ny);
        if (next < 0 || this.flags[next] || !passes(nx, ny)) continue;
        this.flags[next] = 1;
        todo.push(next);
      }
    }
    return this;
  }
  neighbours(x: number, y: number): number {
    let on = 0;
    for (let b = -1; b <= 1; b++)
      for (let a = -1; a <= 1; a++) if (this.has(x + a, y + b)) on++;
    return on;
  }
}

export class LivingEye {
  /** How far the pupil has moved from where it was drawn, and where to. */
  dx = 0;
  dy = 0;
  toX = 0;
  toY = 0;
  readonly span: number;
  private readonly middle: Point;
  private readonly bounds: [number, number, number, number];
  private needed = 0;

  constructor(
    readonly x: number,
    readonly y: number,
    readonly rx: number,
    readonly ry: number,
    private readonly open: Region,
    /** The pupil's outline, a little enlarged, as offsets from its centre. */
    private readonly outline: Point[],
    private readonly underLids: boolean,
  ) {
    let [x0, y0, x1, y1] = [WIDTH, HEIGHT, 0, 0];
    open.each((px, py) => {
      x0 = Math.min(x0, px);
      x1 = Math.max(x1, px);
      y0 = Math.min(y0, py);
      y1 = Math.max(y1, py);
    });
    this.bounds = [x0, y0, x1, y1];
    this.middle = [(x0 + x1) / 2, (y0 + y1) / 2];
    this.span = Math.max(x1 - x0, y1 - y0) + 6;
  }

  private fits(x: number, y: number): number {
    let on = 0;
    for (const [a, b] of this.outline)
      if (this.open.has(Math.round(x + a), Math.round(y + b))) on++;
    return on;
  }

  /** Looks at a point of the picture: from the middle of the eye towards it,
   *  stopping while the whole pupil is still on the white. */
  lookAt(x: number, y: number): void {
    const [cx, cy] = this.aim(x, y);
    this.toX = cx - this.x;
    this.toY = cy - this.y;
  }

  private aim(x: number, y: number): Point {
    const clamp = (n: number) => Math.max(-1, Math.min(1, n));
    // Mostly lid: only room to glance from side to side.
    if (this.underLids)
      return [
        this.x + clamp((x - this.x) / 250) * this.rx,
        this.y + clamp((y - this.y) / 250) * 2,
      ];

    const [mx, my] = this.middle;
    const [x0, y0, x1, y1] = this.bounds;
    if (!this.needed) {
      const all = this.outline.length;
      let most = Math.max(this.fits(this.x, this.y), this.fits(mx, my));
      for (let cy = y0; most < all && cy <= y1; cy += 2)
        for (let cx = x0; most < all && cx <= x1; cx += 2)
          most = Math.max(most, this.fits(cx, cy));
      this.needed = most;
    }
    const dx = x - mx;
    const dy = y - my;
    const length = Math.hypot(dx, dy) || 1;
    const far = Math.min(1, length / 90) * this.span;
    let best: Point | null = null;
    for (let s = 0; s <= far; s++) {
      const cx = mx + (dx / length) * s;
      const cy = my + (dy / length) * s;
      if (this.fits(cx, cy) >= this.needed) best = [cx, cy];
      else if (best) break;
    }
    if (best) return best;

    // Narrow eyes: of the places it fits, the one furthest towards the target.
    let furthest = -Infinity;
    let spot: Point = [this.x, this.y];
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++) {
        const along =
          ((cx - mx) * dx + (cy - my) * dy) / length -
          Math.hypot(cx - mx, cy - my) * 0.2;
        if (along > furthest && this.fits(cx, cy) >= this.needed) {
          furthest = along;
          spot = [cx, cy];
        }
      }
    return spot;
  }
}

const SIDES: Point[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

const insideTrace = (trace: Point[], x: number, y: number): boolean => {
  let inside = false;
  for (let i = 0, j = trace.length - 1; i < trace.length; j = i++) {
    const [xi, yi] = trace[i];
    const [xj, yj] = trace[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
};

const liftOne = (
  recipe: Eye,
  d: Pixels,
  plate: Pixels,
  pupils: Pixels,
): LivingEye => {
  const at = (x: number, y: number) => (y * WIDTH + x) * 4;
  const light = (x: number, y: number) => {
    const i = at(x, y);
    return d[i] + d[i + 1] + d[i + 2];
  };
  const inside = (x: number, y: number) =>
    x >= 1 && y >= 1 && x < WIDTH - 1 && y < HEIGHT - 1;

  const [sx, sy] = recipe.at;
  let [x, y] = recipe.at;
  let [rx, ry] = recipe.pupil ?? [0, 0];
  const dot = !recipe.pupil;
  if (dot) {
    // The dark blob nearest the point, up to half way to white.
    let top = 0;
    let low = Infinity;
    const near: [number, number, number, number][] = [];
    for (let a = -13; a <= 13; a++)
      for (let b = -13; b <= 13; b++) {
        const away = Math.hypot(a, b);
        if (away >= 13 || !inside(sx + a, sy + b)) continue;
        const l = light(sx + a, sy + b);
        near.push([away, sx + a, sy + b, l]);
        top = Math.max(top, l);
        if (away < 8) low = Math.min(low, l);
      }
    const half = low + (top - low) * 0.55;
    const start = near
      .filter((v) => v[3] < low + (top - low) * 0.2)
      .sort((a, b) => a[0] - b[0])[0] ?? [0, sx, sy];
    let [x0, y0, x1, y1] = [WIDTH, HEIGHT, 0, 0];
    new Region(start[1] - 14, start[2] - 14, 29, 29)
      .flood(
        start[1],
        start[2],
        (px, py) =>
          inside(px, py) &&
          Math.hypot(px - start[1], py - start[2]) < 13 &&
          light(px, py) < half,
      )
      .each((px, py) => {
        x0 = Math.min(x0, px);
        x1 = Math.max(x1, px);
        y0 = Math.min(y0, py);
        y1 = Math.max(y1, py);
      });
    x = (x0 + x1) / 2;
    y = (y0 + y1) / 2;
    rx = (x1 - x0 + 1) / 2;
    ry = (y1 - y0 + 1) / 2;
  }

  const rim: [number, number, number][] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * 2 * Math.PI;
    const px = Math.round(x + Math.cos(a) * (rx + 4));
    const py = Math.round(y + Math.sin(a) * (ry + 4));
    if (inside(px, py)) rim.push([px, py, light(px, py)]);
  }
  rim.sort((a, b) => a[2] - b[2]);
  const [wx, wy, bright] = rim[Math.floor(rim.length * 0.7)];
  const w = at(wx, wy);
  const white = [d[w], d[w + 1], d[w + 2]];
  const whiteLength = Math.hypot(white[0], white[1], white[2]);

  const { opening } = recipe;
  const trace = opening && "trace" in opening ? opening.trace : null;
  const ellipse = opening && "radii" in opening ? opening : null;
  const most = Math.max(rx, ry) * 4.6;
  const within = (px: number, py: number) =>
    ellipse
      ? ((px - ellipse.centre[0]) / ellipse.radii[0]) ** 2 +
          ((py - ellipse.centre[1]) / ellipse.radii[1]) ** 2 <
        1
      : Math.hypot(px - sx, py - sy) < most;

  // The window everything below works in: the eye, and the pupil with room.
  const limits = trace
    ? [
        Math.min(...trace.map((p) => p[0])),
        Math.min(...trace.map((p) => p[1])),
        Math.max(...trace.map((p) => p[0])),
        Math.max(...trace.map((p) => p[1])),
      ]
    : ellipse
      ? [
          ellipse.centre[0] - ellipse.radii[0],
          ellipse.centre[1] - ellipse.radii[1],
          ellipse.centre[0] + ellipse.radii[0],
          ellipse.centre[1] + ellipse.radii[1],
        ]
      : [sx - most, sy - most, sx + most, sy + most];
  const left = Math.floor(Math.max(1, Math.min(limits[0], x - rx - 8)));
  const top = Math.floor(Math.max(1, Math.min(limits[1], y - ry - 8)));
  const right = Math.ceil(Math.min(WIDTH - 2, Math.max(limits[2], x + rx + 8)));
  const bottom = Math.ceil(Math.min(HEIGHT - 2, Math.max(limits[3], y + ry + 8)));
  const region = () => new Region(left, top, right - left + 1, bottom - top + 1);
  const nearPupil = (
    pad: number,
    visit: (x: number, y: number, i: number) => void,
  ) => {
    const y1 = Math.min(bottom, y + ry + pad);
    const x1 = Math.min(right, x + rx + pad);
    for (let py = Math.max(top, Math.floor(y - ry - pad)); py <= y1; py++)
      for (let px = Math.max(left, Math.floor(x - rx - pad)); px <= x1; px++)
        visit(px, py, core.index(px, py));
  };
  const inPupil = (px: number, py: number, pad: number) =>
    ((px - x) / (rx + pad)) ** 2 + ((py - y) / (ry + pad)) ** 2 < 1;

  // The pupil itself. Whatever is dark and joined to the middle, plus, in big
  // round ones, the highlights it encloses.
  const core = region();
  let darkest = Infinity;
  let darkX = Math.round(x);
  let darkY = Math.round(y);
  nearPupil(0, (px, py) => {
    if (!inPupil(px, py, 0) || light(px, py) >= darkest) return;
    darkest = light(px, py);
    darkX = px;
    darkY = py;
  });
  const ink = at(darkX, darkY);
  const dark = [d[ink], d[ink + 1], d[ink + 2]];
  const half = darkest + (bright - darkest) * 0.45;
  core.flood(darkX, darkY, (px, py) => inPupil(px, py, 1) && light(px, py) < half);
  if (!dot && rx / ry > 0.5) {
    const wall = darkest + (bright - darkest) * 0.62;
    const x0 = Math.floor(x - rx - 3);
    const y0 = Math.floor(y - ry - 3);
    const outside = new Region(
      x0,
      y0,
      Math.ceil(x + rx + 3) - x0 + 1,
      Math.ceil(y + ry + 3) - y0 + 1,
    ).flood(
      x0,
      y0,
      (px, py) =>
        !core.has(px, py) && (!inPupil(px, py, 1) || light(px, py) > wall),
    );
    nearPupil(2, (px, py, i) => {
      if (inPupil(px, py, 1) && !outside.has(px, py)) core.flags[i] = 1;
    });
  }

  // The white. Colour alone can leak through a pale outline, so the match gets
  // stricter until the flood stops at the eye instead of at the limit.
  let hue = 0;
  let level = 0;
  const pale = (px: number, py: number) => {
    const i = at(px, py);
    const [r, g, b] = [d[i], d[i + 1], d[i + 2]];
    return (
      r + g + b > bright * level &&
      (r * white[0] + g * white[1] + b * white[2]) /
        (Math.sqrt(r * r + g * g + b * b) * whiteLength) >
        hue
    );
  };
  let open = region();
  for (const [h, l] of ellipse
    ? [[0.9975, 0.72]]
    : [
        [0.993, 0.72],
        [0.995, 0.77],
        [0.9965, 0.82],
        [0.9975, 0.86],
        [0.9985, 0.89],
      ]) {
    hue = h;
    level = l;
    let leaked = false;
    open = region();
    if (trace)
      for (let py = top; py <= bottom; py++)
        for (let px = left; px <= right; px++)
          open.flags[open.index(px, py)] = insideTrace(trace, px, py) ? 1 : 0;
    else
      open.flood(wx, wy, (px, py) => {
        if (core.has(px, py)) return true;
        if (!pale(px, py)) return false;
        if (within(px, py)) return true;
        leaked = true;
        return false;
      });
    if (ellipse || !leaked) break;
  }

  // Soft pixels round the pupil: its own edge, unless the outline is nearer.
  const edge: Point[] = [];
  core.each((px, py) => {
    if (SIDES.some(([a, b]) => !core.has(px + a, py + b))) edge.push([px, py]);
  });
  const REACH = 5;
  const away = new Float32Array(core.flags.length).fill(Infinity);
  for (const [ex, ey] of edge)
    for (let b = -REACH; b <= REACH; b++)
      for (let a = -REACH; a <= REACH; a++) {
        const i = core.index(ex + a, ey + b);
        if (i >= 0) away[i] = Math.min(away[i], Math.hypot(a, b));
      }
  const outlineInk = region();
  nearPupil(7, (px, py, i) => {
    if (!core.flags[i] && away[i] > 2.3 && !pale(px, py)) outlineInk.flags[i] = 1;
  });
  const outlineNearer = (px: number, py: number, own: number) => {
    for (let b = -3; b <= 3; b++)
      for (let a = -3; a <= 3; a++)
        if (Math.hypot(a, b) <= own && outlineInk.has(px + a, py + b)) return true;
    return false;
  };
  const halo = region();
  nearPupil(7, (px, py, i) => {
    if (core.flags[i] || light(px, py) > bright * 0.97) return;
    if (trace ? open.flags[i] && away[i] <= 4 : away[i] <= 3 && !outlineNearer(px, py, away[i]))
      halo.flags[i] = 1;
  });

  // Paint the white in behind it from the nearest white, so flat shading keeps
  // its edge, then settle it with a light blur and a little grain.
  const hole = region();
  for (let i = 0; i < hole.flags.length; i++)
    hole.flags[i] =
      (core.flags[i] || halo.flags[i]) && (!trace || open.flags[i]) ? 1 : 0;
  const source: number[] = [];
  nearPupil(7, (px, py, i) => {
    if (hole.flags[i] || !open.flags[i] || !pale(px, py)) return;
    if (!SIDES.some(([a, b]) => hole.has(px + a, py + b))) return;
    let [r, g, b, n] = [0, 0, 0, 0];
    for (let v = -3; v <= 3; v++)
      for (let u = -3; u <= 3; u++) {
        const [qx, qy] = [px + u, py + v];
        if (hole.has(qx, qy) || !open.has(qx, qy) || light(qx, qy) <= bright * 0.72)
          continue;
        const q = at(qx, qy);
        r += d[q];
        g += d[q + 1];
        b += d[q + 2];
        n++;
      }
    source.push(px, py, r / n, g / n, b / n);
  });
  let fill = new Float32Array(hole.flags.length * 3);
  hole.each((px, py, i) => {
    let nearest = Infinity;
    let pick = -1;
    for (let s = 0; s < source.length; s += 5) {
      const l = (source[s] - px) ** 2 + (source[s + 1] - py) ** 2;
      if (l < nearest) {
        nearest = l;
        pick = s;
      }
    }
    for (let j = 0; j < 3; j++)
      fill[i * 3 + j] = pick < 0 ? white[j] : source[pick + 2 + j];
  });
  for (let pass = 0; pass < 4; pass++) {
    const next = new Float32Array(fill.length);
    hole.each((px, py, i) => {
      for (let j = 0; j < 3; j++) {
        let total = fill[i * 3 + j];
        let n = 1;
        for (const [a, b] of SIDES) {
          const o = hole.index(px + a, py + b);
          if (o < 0 || !hole.flags[o]) continue;
          total += fill[o * 3 + j];
          n++;
        }
        next[i * 3 + j] = total / n;
      }
    });
    fill = next;
  }
  hole.each((px, py, i) => {
    const grain = (Math.random() - 0.5) * 5;
    for (let j = 0; j < 3; j++) plate[at(px, py) + j] = fill[i * 3 + j] + grain;
  });

  // The cut-out: solid middle, and an edge as strong as it was drawn over that
  // white.
  nearPupil(7, (px, py, i) => {
    const solid = core.flags[i] === 1;
    if (!solid && away[i] > 4) return;
    const under = hole.flags[i]
      ? fill[i * 3] + fill[i * 3 + 1] + fill[i * 3 + 2]
      : bright;
    const strength = Math.max(
      0,
      Math.min(1, (under - light(px, py)) / Math.max(under - darkest, 1)),
    );
    const soft = !solid || away[i] === 0;
    const o = at(px, py);
    for (let j = 0; j < 3; j++) pupils[o + j] = soft ? dark[j] : d[o + j];
    pupils[o + 3] =
      255 *
      (!soft
        ? 1
        : solid
          ? Math.min(1, strength * 1.15)
          : halo.flags[i] && strength > 0.08
            ? strength
            : 0);
  });

  const margin = 1 + Math.min(rx, ry) * 0.08;
  const skip = Math.max(1, Math.floor(edge.length / 48));
  const outline = edge
    .filter((_, i) => i % skip === 0)
    .map(([a, b]): Point => {
      const grow = 1 + margin / (Math.hypot(a - x, b - y) || 1);
      return [(a - x) * grow, (b - y) * grow];
    });

  halo.each((_x, _y, i) => {
    open.flags[i] = 1;
  });
  // Film grain leaves pinholes in the flood; fill any that are surrounded.
  if (!trace)
    for (let pass = 0; pass < 3; pass++) {
      const add: number[] = [];
      for (let py = top; py <= bottom; py++)
        for (let px = left; px <= right; px++) {
          const i = open.index(px, py);
          if (!open.flags[i] && within(px, py) && open.neighbours(px, py) >= 6)
            add.push(i);
        }
      if (!add.length) break;
      for (const i of add) open.flags[i] = 1;
    }
  // The pupil is clipped a pixel inside the outline, with a soft edge.
  open.each((px, py) => {
    plate[at(px, py) + 3] = (Math.max(0, open.neighbours(px, py) - 5) / 4) * 255;
  });

  return new LivingEye(x, y, rx, ry, open, outline, !!trace);
};

export interface LiftedEyes {
  eyes: LivingEye[];
  /** The still with empty eyeballs. Alpha is where a pupil may be drawn. */
  plate: ImageData;
  /** The pupils alone, where they were. */
  pupils: ImageData;
}

const breathe = () => new Promise((resolve) => setTimeout(resolve));

/** Lifts every pupil out of the still, giving the page a turn in between. */
export const liftEyes = async (
  img: HTMLImageElement,
  recipes: Eye[],
): Promise<LiftedEyes> => {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("2D canvas is not available");
  g.drawImage(img, 0, 0, WIDTH, HEIGHT);
  const still = g.getImageData(0, 0, WIDTH, HEIGHT).data;
  const plate = new ImageData(new Uint8ClampedArray(still), WIDTH, HEIGHT);
  const pupils = new ImageData(WIDTH, HEIGHT);
  for (let i = 3; i < plate.data.length; i += 4) plate.data[i] = 0;
  const eyes: LivingEye[] = [];
  let since = performance.now();
  for (const recipe of recipes) {
    if (performance.now() - since > 8) {
      await breathe();
      since = performance.now();
    }
    eyes.push(liftOne(recipe, still, plate.data, pupils.data));
  }
  return { eyes, plate, pupils };
};
