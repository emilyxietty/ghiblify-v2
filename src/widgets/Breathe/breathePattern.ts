import type { BreatheMinutes, BreatheMode } from "../../config/widgetConfig";

export type BreathePhase = "in" | "out" | "hold";

interface BreatheStep {
  phase: BreathePhase;
  seconds: number;
}

const breath = (inhale: number, exhale: number): BreatheStep[] => [
  { phase: "in", seconds: inhale },
  { phase: "out", seconds: exhale },
];

/** One full cycle of each mode; a session repeats it. */
export const BREATHE_PATTERNS: Record<BreatheMode, readonly BreatheStep[]> = {
  flow: breath(5, 5),
  calm: breath(4, 6),
  reset: [
    ...breath(5, 5),
    ...breath(5, 5),
    ...breath(5, 5),
    { phase: "hold", seconds: 5 },
  ],
};

const sum = (steps: readonly BreatheStep[]): number =>
  steps.reduce((total, step) => total + step.seconds, 0);

export const cycleSeconds = (mode: BreatheMode): number =>
  sum(BREATHE_PATTERNS[mode]);

/** How long a session runs. The chosen minutes count breathing only, so
 *  Reset's pauses come on top. The pause after the very last breath is
 *  dropped: there is no next inhale to lead into. */
export const sessionSeconds = (
  mode: BreatheMode,
  minutes: BreatheMinutes,
): number => {
  const steps = BREATHE_PATTERNS[mode];
  const holds = sum(steps.filter((step) => step.phase === "hold"));
  const cycles = (minutes * 60) / (sum(steps) - holds);
  return cycles * sum(steps) - holds;
};

export interface BreatheMoment {
  phase: BreathePhase;
  /** 0-1 through the current phase. */
  progress: number;
  /** Seconds left in the current phase. */
  left: number;
  /** When the current breath began (a hold belongs to the next one). */
  breathStart: number;
}

export const momentAt = (mode: BreatheMode, t: number): BreatheMoment => {
  const steps = BREATHE_PATTERNS[mode];
  const cycle = sum(steps);
  const cycleStart = Math.floor(t / cycle) * cycle;
  let start = cycleStart;
  let breathStart = cycleStart;
  for (const { phase, seconds } of steps) {
    if (phase === "in") breathStart = start;
    const end = start + seconds;
    if (t < end) {
      return {
        phase,
        progress: (t - start) / seconds,
        left: end - t,
        breathStart: phase === "hold" ? end : breathStart,
      };
    }
    start = end;
  }
  return {
    phase: "in",
    progress: 0,
    left: steps[0].seconds,
    breathStart: start,
  };
};

/** How full the lungs are, 0-1. The same easing the wave is drawn with. */
export const fullness = ({ phase, progress }: BreatheMoment): number => {
  if (phase === "hold") return 0;
  const half = (1 - Math.cos(Math.PI * progress)) / 2;
  return phase === "in" ? half : 1 - half;
};

/** The wave between two times, as an SVG path with one x unit per
 *  second and y running 0 (full) to 1 (empty). */
export const wavePath = (
  mode: BreatheMode,
  from: number,
  to: number,
): string => {
  const cycle = cycleSeconds(mode);
  let x = Math.floor(from / cycle) * cycle;
  let d = `M${x} 1`;
  while (x < to) {
    for (const { phase, seconds } of BREATHE_PATTERNS[mode]) {
      const end = x + seconds;
      if (phase === "hold") d += `H${end}`;
      else {
        // 0.3642 is the control-point length at which a cubic matches
        // half a cosine.
        const reach = seconds * 0.3642;
        const [y0, y1] = phase === "in" ? [1, 0] : [0, 1];
        d += `C${x + reach} ${y0} ${end - reach} ${y1} ${end} ${y1}`;
      }
      x = end;
    }
  }
  return d;
};
