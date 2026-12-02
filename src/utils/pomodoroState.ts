// ---------------------------------------------------------------------------
// Shared Pomodoro timer state.
// One JSON blob in localStorage, mirrored across tabs by the `storage`
// event. A running period is stored as the wall-clock time it ends, never
// as a count, so every tab derives the same remaining time from
// Date.now() - hidden, throttled, asleep, or opened after a gap with no
// tab alive. Nothing ticks a shared counter and nothing is written per
// second; tabs only write on a user action or when a period ends.
//
// Lives outside the widget because the extension's background contexts
// (src/background/) end a period too, when no tab is alive at its
// deadline. Nothing here may touch the DOM or storage at module load:
// the service worker imports it.
// ---------------------------------------------------------------------------

import { POMODORO_STATE_KEY } from "./pomodoroMode";

export const DEFAULT_POMODORO_MINUTES = 25;
export const DEFAULT_BREAK_MINUTES = 5;
/** Longest period, a day. Also keeps every deadline far inside exact
 *  float range, so deadline arithmetic never rounds. */
export const MAX_MINUTES = 24 * 60;

// Shared with the edit panel, which reads the mode to open its
// Background control on the right surface.
export const POMODORO_KEY = POMODORO_STATE_KEY;

/** A period that ended longer ago than this completes without a chime,
 *  so a tab opened hours later does not ring as it loads. */
export const LATE_CHIME_LIMIT_MS = 2 * 60_000;

/** The `chrome.alarms` alarm that wakes the background script at the
 *  running period's deadline. */
export const POMODORO_ALARM = "pomodoro";

/** Sent by a private-window page to Firefox's event page, asking it to
 *  set the alarm from the timer it can see. */
export const POMODORO_SYNC_MESSAGE = "ghiblify:pomodoro:sync";

export interface PomodoroBlob {
  v: 2;
  isBreak: boolean;
  /** Concentration mode, mirrored across tabs. */
  focusMode: boolean;
  /** Epoch ms the running period ends at. null = paused or idle. */
  endsAt: number | null;
  /** Time left in each mode while it is not running. */
  pomodoroRemainingMs: number;
  breakRemainingMs: number;
  /** Period lengths, in seconds. */
  pomodoroOriginal: number;
  breakOriginal: number;
}

const finite = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

const positive = (v: unknown): number | null => {
  const n = finite(v);
  return n !== null && n > 0 ? n : null;
};

/** Any stored shape -> a valid blob. Time left never exceeds its
 *  period's length. v1 kept a per-second count and a leader tab id; a
 *  v1 timer that was running resumes from its last count, which is
 *  what the next tab to open would have done. */
const normalizePomodoro = (raw: unknown, now: number): PomodoroBlob => {
  const r =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const pomodoroOriginal = Math.min(
    MAX_MINUTES * 60,
    positive(r.pomodoroOriginal) ?? DEFAULT_POMODORO_MINUTES * 60,
  );
  const breakOriginal = Math.min(
    MAX_MINUTES * 60,
    positive(r.breakOriginal) ?? DEFAULT_BREAK_MINUTES * 60,
  );
  const isBreak = r.isBreak === true;
  const focusMode = r.focusMode === true;
  if (r.v === 2) {
    return {
      v: 2,
      isBreak,
      focusMode,
      pomodoroOriginal,
      breakOriginal,
      endsAt: finite(r.endsAt),
      pomodoroRemainingMs: Math.min(
        pomodoroOriginal * 1000,
        positive(r.pomodoroRemainingMs) ?? Infinity,
      ),
      breakRemainingMs: Math.min(
        breakOriginal * 1000,
        positive(r.breakRemainingMs) ?? Infinity,
      ),
    };
  }
  const pomodoroRemainingMs =
    Math.min(pomodoroOriginal, positive(r.pomodoroSeconds) ?? Infinity) * 1000;
  const breakRemainingMs =
    Math.min(breakOriginal, positive(r.breakSeconds) ?? Infinity) * 1000;
  // A running v1 count already at zero was ending, not starting over.
  const activeCount = finite(isBreak ? r.breakSeconds : r.pomodoroSeconds);
  const activeMs =
    activeCount !== null && activeCount <= 0
      ? 0
      : isBreak
        ? breakRemainingMs
        : pomodoroRemainingMs;
  return {
    v: 2,
    isBreak,
    focusMode,
    pomodoroOriginal,
    breakOriginal,
    pomodoroRemainingMs,
    breakRemainingMs,
    endsAt: r.isRunning === true ? now + activeMs : null,
  };
};

const parseJson = (raw: string | null): unknown => {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

export const readPomodoro = (): PomodoroBlob => {
  let raw: unknown = null;
  try {
    raw = parseJson(localStorage.getItem(POMODORO_KEY));
  } catch {
    /* storage unavailable - defaults */
  }
  return normalizePomodoro(raw ?? { v: 2 }, Date.now());
};

const pomodoroAlarms = () =>
  typeof chrome !== "undefined" ? chrome.alarms : undefined;

const armPomodoroAlarm = (
  alarms: typeof chrome.alarms,
  s: PomodoroBlob,
): void => {
  try {
    const done =
      s.endsAt !== null && s.endsAt > Date.now()
        ? alarms.create(POMODORO_ALARM, { when: s.endsAt })
        : alarms.clear(POMODORO_ALARM);
    void Promise.resolve(done).catch(() => undefined);
  } catch {
    /* ignore - live pages still complete the period */
  }
};

/** Point the background alarm at this blob's deadline, or drop it.
 *  A no-op where `chrome.alarms` is missing: the web demo, which leaves
 *  completion to the page, and the offscreen document, whose alarm has
 *  already fired.
 *
 *  A private-window page does not touch the alarm itself. Next to normal
 *  windows (Firefox) its blob is separate but the alarm is shared, so it
 *  would clear or move a normal-window timer's alarm; in permanent
 *  private browsing every context, the background included, shares one
 *  private blob. So it asks the background, which sees the right blob
 *  in both cases, to set the alarm instead. */
export const syncPomodoroAlarm = (s: PomodoroBlob): void => {
  const alarms = pomodoroAlarms();
  if (!alarms) return;
  if (chrome.extension?.inIncognitoContext) {
    try {
      void Promise.resolve(
        chrome.runtime.sendMessage({ type: POMODORO_SYNC_MESSAGE }),
      ).catch(() => undefined);
    } catch {
      /* no background listening - live pages still complete the period */
    }
    return;
  }
  armPomodoroAlarm(alarms, s);
};

/** The background's own sync, from the blob it can see. Used by
 *  Firefox's event page, which has localStorage; never by Chrome's
 *  service worker, which has none and would read an idle timer. */
export const syncPomodoroAlarmFromBackground = (): void => {
  const alarms = pomodoroAlarms();
  if (alarms) armPomodoroAlarm(alarms, readPomodoro());
};

export const writePomodoro = (s: PomodoroBlob) => {
  try {
    localStorage.setItem(POMODORO_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
  syncPomodoroAlarm(s);
};

/** Read-modify-write against the latest stored blob, never a tab's
 *  possibly stale React copy. */
export const updatePomodoro = (
  fn: (s: PomodoroBlob) => PomodoroBlob,
): PomodoroBlob => {
  const prev = readPomodoro();
  const next = fn(prev);
  if (next !== prev) writePomodoro(next);
  return next;
};

// One-time upgrade of the older shapes: the 8 pre-blob `pomodoro_*` /
// `break_*` keys, and the v1 blob. Idempotent - a v2 blob is left alone.
const LEGACY_POMODORO_KEYS = [
  "pomodoro_seconds_left",
  "break_seconds_left",
  "pomodoro_is_running",
  "pomodoro_is_break",
  "pomodoro_original_seconds",
  "break_original_seconds",
  "pomodoro_focus_mode",
  "pomodoro_leader",
];

export const migratePomodoro = () => {
  try {
    let raw = parseJson(localStorage.getItem(POMODORO_KEY));
    if (
      !raw &&
      LEGACY_POMODORO_KEYS.some((k) => localStorage.getItem(k) !== null)
    ) {
      const int = (k: string) => {
        const v = localStorage.getItem(k);
        const n = v === null ? NaN : parseInt(v, 10);
        return Number.isFinite(n) ? n : undefined;
      };
      raw = {
        isRunning: localStorage.getItem("pomodoro_is_running") === "true",
        isBreak: localStorage.getItem("pomodoro_is_break") === "true",
        focusMode: localStorage.getItem("pomodoro_focus_mode") === "true",
        pomodoroSeconds: int("pomodoro_seconds_left"),
        breakSeconds: int("break_seconds_left"),
        pomodoroOriginal: int("pomodoro_original_seconds"),
        breakOriginal: int("break_original_seconds"),
      };
    }
    LEGACY_POMODORO_KEYS.forEach((k) => localStorage.removeItem(k));
    if (raw && (raw as { v?: unknown }).v !== 2) {
      writePomodoro(normalizePomodoro(raw, Date.now()));
    }
  } catch {
    /* ignore */
  }
};

export const lengthMs = (s: PomodoroBlob) =>
  (s.isBreak ? s.breakOriginal : s.pomodoroOriginal) * 1000;

export const pausedMs = (s: PomodoroBlob) =>
  s.isBreak ? s.breakRemainingMs : s.pomodoroRemainingMs;

export const remainingMs = (s: PomodoroBlob, now: number) =>
  s.endsAt === null
    ? pausedMs(s)
    : Math.min(lengthMs(s), Math.max(0, s.endsAt - now));

/** Stop the current mode with `ms` left on it. */
export const withRemaining = (s: PomodoroBlob, ms: number): PomodoroBlob => {
  const left = Math.min(lengthMs(s), Math.max(0, ms));
  return s.isBreak
    ? { ...s, endsAt: null, breakRemainingMs: left }
    : { ...s, endsAt: null, pomodoroRemainingMs: left };
};

/** Give the current mode a new length and reset it to full. */
export const withLength = (s: PomodoroBlob, seconds: number): PomodoroBlob =>
  s.isBreak
    ? { ...s, endsAt: null, breakOriginal: seconds, breakRemainingMs: seconds * 1000 }
    : { ...s, endsAt: null, pomodoroOriginal: seconds, pomodoroRemainingMs: seconds * 1000 };

/** The period after this one: the other mode, both back to their own
 *  full length (custom lengths carry over from cycle to cycle). */
const nextPeriod = (s: PomodoroBlob): PomodoroBlob => ({
  ...s,
  endsAt: null,
  isBreak: !s.isBreak,
  pomodoroRemainingMs: s.pomodoroOriginal * 1000,
  breakRemainingMs: s.breakOriginal * 1000,
});

export interface Completion {
  wasBreak: boolean;
  lateMs: number;
}

/** End the running period if it is due. The read-check-write is one
 *  synchronous step, so of every tab, timer and background context
 *  racing for the same deadline exactly one gets a Completion back; the
 *  rest find endsAt already null. That one plays the chime. */
const claimCompletion = (): Completion | null => {
  const s = readPomodoro();
  const now = Date.now();
  if (s.endsAt === null || now < s.endsAt) return null;
  writePomodoro(nextPeriod(s));
  return { wasBreak: s.isBreak, lateMs: now - s.endsAt };
};

/** The claim under a Web Lock, so it stays exclusive even if the
 *  extension's pages ever run in separate processes. The lock is an
 *  extra: where it is missing or refused (the demo with site data
 *  blocked), the plain synchronous claim still runs. */
export const claimCompletionLocked = async (): Promise<Completion | null> => {
  if (!("locks" in navigator)) return claimCompletion();
  try {
    return await navigator.locks.request("ghiblify-pomodoro", claimCompletion);
  } catch {
    return claimCompletion();
  }
};
