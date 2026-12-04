/**
 * The Breathe widget's two soundscapes, computed sample by sample for
 * the same reasons as the pomodoro chimes: nothing to ship, nothing to
 * license. Each renders one seamless loop, and the same loop every time.
 */

const TAU = Math.PI * 2;
/** The end of a loop is faded into its own start over this long. */
const SEAM_SECONDS = 2;

/** mulberry32 - repeatable randomness. */
const randomFrom = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
};

type Filter = (input: number) => number;

const lowpass = (frequency: number, rate: number): Filter => {
  const amount = 1 - Math.exp((-TAU * frequency) / rate);
  let value = 0;
  return (input) => (value += amount * (input - value));
};

const bandpass = (frequency: number, q: number, rate: number): Filter => {
  const w = (TAU * frequency) / rate;
  const alpha = Math.sin(w) / (2 * q);
  const a0 = 1 + alpha;
  const b = alpha / a0;
  const a1 = (-2 * Math.cos(w)) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = b * (x - x2) - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
};

type Stereo = [Float32Array, Float32Array];

/** Add a tone that slides between two pitches, swelling in and out. */
const addTone = (
  out: Stereo,
  rate: number,
  at: number,
  seconds: number,
  [from, to]: [number, number],
  gain: number,
  pan: number,
) => {
  const start = Math.floor(at * rate);
  const length = Math.floor(seconds * rate);
  let angle = 0;
  for (let i = 0; i < length && start + i < out[0].length; i++) {
    const p = i / length;
    angle += (TAU * (from + (to - from) * p)) / rate;
    const sample = Math.sin(angle) * Math.sin(Math.PI * p) ** 1.5 * gain;
    out[0][start + i] += sample * (1 - pan);
    out[1][start + i] += sample * pan;
  }
};

const closeLoop = (rendered: Stereo, rate: number): Stereo =>
  rendered.map((channel) => {
    const seam = SEAM_SECONDS * rate;
    const loop = channel.slice(0, channel.length - seam);
    for (let i = 0; i < seam; i++) {
      const p = ((i / seam) * Math.PI) / 2;
      loop[i] =
        channel[i] * Math.sin(p) + channel[loop.length + i] * Math.cos(p);
    }
    return loop;
  }) as Stereo;

const blank = (seconds: number, rate: number): Stereo => {
  const length = (seconds + SEAM_SECONDS) * rate;
  return [new Float32Array(length), new Float32Array(length)];
};

/** Wind in the canopy, a few small birds, and one kodama rattling its
 *  head somewhere in the trees. */
export const renderForest = (rate: number): Stereo => {
  const seconds = 24;
  const out = blank(seconds, rate);
  const random = randomFrom(7);

  out.forEach((channel, side) => {
    const body = lowpass(420, rate);
    const soften = lowpass(900, rate);
    const leaves = bandpass(2600, 0.6, rate);
    for (let i = 0; i < channel.length; i++) {
      const time = i / rate;
      const gust =
        0.55 +
        0.28 * Math.sin(time * 0.52 + side * 0.5) +
        0.17 * Math.sin(time * 1.21 + 1.7 + side * 0.8);
      const noise = random() * 2 - 1;
      channel[i] =
        soften(body(noise)) * gust * 0.75 + leaves(noise) * gust ** 2 * 0.045;
    }
  });

  const birds: Array<[number, number, number]> = [
    [2.6, 3100, 0.25],
    [7.9, 2700, 0.75],
    [12.4, 3300, 0.35],
    [18.8, 2850, 0.65],
  ];
  for (const [at, pitch, pan] of birds) {
    const notes = 2 + Math.floor(random() * 3);
    for (let n = 0; n < notes; n++) {
      const note = pitch * (1 + (random() - 0.5) * 0.16);
      addTone(out, rate, at + n * 0.21, 0.13, [note * 1.1, note], 0.035, pan);
    }
  }

  for (let click = 0, at = 15.2; click < 9; click++) {
    addTone(out, rate, at, 0.028, [1250, 980], 0.05, 0.8);
    at += 0.075 + click * 0.006;
  }
  return closeLoop(out, rate);
};

/** A Japanese summer evening: a distant chorus of cicadas, and two
 *  higurashi calling to each other over it. */
export const renderCicadas = (rate: number): Stereo => {
  const seconds = 24;
  const out = blank(seconds, rate);
  const random = randomFrom(21);

  out.forEach((channel, side) => {
    const chorus = bandpass(4700, 2.2, rate);
    const soften = lowpass(5200, rate);
    const air = lowpass(380, rate);
    for (let i = 0; i < channel.length; i++) {
      const time = i / rate;
      const swell = 0.7 + 0.3 * Math.sin(time * 0.43 + side * 1.1);
      const shimmer = 0.72 + 0.28 * Math.sin(TAU * 47 * time + side);
      const noise = random() * 2 - 1;
      channel[i] =
        soften(chorus(noise)) * swell * shimmer * 0.28 + air(noise) * 0.15;
    }
  });

  const calls: Array<[number, number, number, number]> = [
    [1.4, 3650, 0.08, 0.28],
    [9.2, 3480, 0.058, 0.76],
    [16.6, 3600, 0.069, 0.34],
  ];
  for (const [start, pitch, gain, pan] of calls) {
    const pulses = 26;
    for (let n = 0, at = start; n < pulses; n++) {
      const p = n / pulses;
      const level = gain * Math.sin(Math.PI * Math.min(1, p * 1.15 + 0.08));
      const note = pitch * (1 - p * 0.07);
      addTone(out, rate, at, 0.1, [note, note * 0.985], level, pan);
      at += 0.115 + p * 0.07;
    }
  }
  return closeLoop(out, rate);
};
