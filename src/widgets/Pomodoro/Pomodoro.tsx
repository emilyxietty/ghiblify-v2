import React, { useCallback, useEffect, useRef, useState } from "react";
import { assetUrl } from "../../utils/assetUrl";
import { Button } from "../../components/ui/Button/Button";
import { useAppContext } from "../../contexts/AppContext";
import { isPomodoroImageKey } from "../../config/widgetConfig";
import { POMODORO_STATE_KEY } from "../../utils/pomodoroMode";
import {
  isHighlightTextColor,
  resolveForeground,
} from "../../utils/textHighlight";
import { useT } from "../../i18n/i18n";
import { CloseIcon } from "../../components/ui/Icons/Icons";
import { CenterFocusStrongIcon, PauseCircleIcon, PlayCircleFilledWhiteIcon, ReplayCircleFilledIcon } from "../../components/ui/Icons/Icons";
import {
  canPlayPomodoroChime,
  playPomodoroChime,
  primePomodoroAudio,
  isPomodoroSoundKey,
  type PomodoroSoundKey,
} from "../../utils/pomodoroChime";
import {
  POMODORO_LEGACY_DIMS,
  type PomodoroSize,
} from "../../config/widgetConfig";
import "./Pomodoro.css";

const DEFAULT_POMODORO_MINUTES = 25;
const DEFAULT_BREAK_MINUTES = 5;
/** Longest period, a day. Also keeps every deadline far inside exact
 *  float range, so deadline arithmetic never rounds. */
const MAX_MINUTES = 24 * 60;

const POMODORO_IMAGES = [
  "catbus.gif",
  "chibi.gif",
  "heen.gif",
  "mei.gif",
  "noface.gif",
  "sootsprite.gif",
];

/** The sticker for this break: the one the user picked, or a fresh
 *  random pick when they have not picked (the original behaviour, and
 *  still the default). */
const pickTimerImage = (choice: unknown): string =>
  isPomodoroImageKey(choice) && choice !== "random"
    ? `${choice}.gif`
    : POMODORO_IMAGES[Math.floor(Math.random() * POMODORO_IMAGES.length)];

// ---------------------------------------------------------------------------
// Shared timer state.
// One JSON blob in localStorage, mirrored across tabs by the `storage`
// event. A running period is stored as the wall-clock time it ends, never
// as a count, so every tab derives the same remaining time from
// Date.now() - hidden, throttled, asleep, or opened after a gap with no
// tab alive. Nothing ticks a shared counter and nothing is written per
// second; tabs only write on a user action or when a period ends.
// ---------------------------------------------------------------------------

// Shared with the edit panel, which reads the mode to open its
// Background control on the right surface.
const POMODORO_KEY = POMODORO_STATE_KEY;

/** A period that ended longer ago than this completes without a chime,
 *  so a tab opened hours later does not ring as it loads. */
const LATE_CHIME_LIMIT_MS = 2 * 60_000;

interface PomodoroBlob {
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

const readPomodoro = (): PomodoroBlob => {
  let raw: unknown = null;
  try {
    raw = parseJson(localStorage.getItem(POMODORO_KEY));
  } catch {
    /* storage unavailable - defaults */
  }
  return normalizePomodoro(raw ?? { v: 2 }, Date.now());
};

const writePomodoro = (s: PomodoroBlob) => {
  try {
    localStorage.setItem(POMODORO_KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
};

/** Read-modify-write against the latest stored blob, never a tab's
 *  possibly stale React copy. */
const updatePomodoro = (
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

const migratePomodoro = () => {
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
migratePomodoro();

const lengthMs = (s: PomodoroBlob) =>
  (s.isBreak ? s.breakOriginal : s.pomodoroOriginal) * 1000;

const pausedMs = (s: PomodoroBlob) =>
  s.isBreak ? s.breakRemainingMs : s.pomodoroRemainingMs;

const remainingMs = (s: PomodoroBlob, now: number) =>
  s.endsAt === null
    ? pausedMs(s)
    : Math.min(lengthMs(s), Math.max(0, s.endsAt - now));

/** Stop the current mode with `ms` left on it. */
const withRemaining = (s: PomodoroBlob, ms: number): PomodoroBlob => {
  const left = Math.min(lengthMs(s), Math.max(0, ms));
  return s.isBreak
    ? { ...s, endsAt: null, breakRemainingMs: left }
    : { ...s, endsAt: null, pomodoroRemainingMs: left };
};

/** Give the current mode a new length and reset it to full. */
const withLength = (s: PomodoroBlob, seconds: number): PomodoroBlob =>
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

interface Completion {
  wasBreak: boolean;
  lateMs: number;
}

/** End the running period if it is due. The read-check-write is one
 *  synchronous step, so of every tab and timer racing for the same
 *  deadline exactly one gets a Completion back; the rest find endsAt
 *  already null. That one plays the chime. */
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
const claimCompletionLocked = async (): Promise<Completion | null> => {
  if (!("locks" in navigator)) return claimCompletion();
  try {
    return await navigator.locks.request("ghiblify-pomodoro", claimCompletion);
  } catch {
    return claimCompletion();
  }
};

/** How long a tab that cannot sound the chime waits before claiming,
 *  so the tab where Play was pressed (its audio already running) wins
 *  even while hidden, where its timer can be held for up to a second. */
const UNPRIMED_CLAIM_DELAY_MS = 1500;

/** The current time, repainted just after each displayed second flips
 *  while a period runs, and at once when the tab is shown again.
 *  Throttling only delays a repaint; it never changes the count.
 *  Calls `onDue` once the deadline has passed (this also catches a
 *  machine waking from sleep). */
const useCountdownNow = (
  endsAt: number | null,
  onDue: () => void,
): number => {
  const [now, setNow] = useState(Date.now);
  // A new deadline needs a fresh clock in the same render, or the first
  // frame after Play is computed from whenever the clock last ticked.
  const [seenEndsAt, setSeenEndsAt] = useState(endsAt);
  if (endsAt !== seenEndsAt) {
    setSeenEndsAt(endsAt);
    setNow(Date.now());
  }

  useEffect(() => {
    if (endsAt === null) return;
    let timer = 0;
    const tick = () => {
      window.clearTimeout(timer);
      const current = Date.now();
      setNow(current);
      const left = endsAt - current;
      if (left <= 0) {
        onDue();
        return;
      }
      timer = window.setTimeout(tick, (left % 1000 || 1000) + 20);
    };
    const onShow = () => {
      if (document.visibilityState === "visible") tick();
    };
    tick();
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onShow);
      window.removeEventListener("focus", onShow);
    };
  }, [endsAt, onDue]);

  return now;
};

const Pomodoro: React.FC = () => {
  const t = useT();
  const [inputValue, setInputValue] = useState<string>("");
  const [state, setState] = useState<PomodoroBlob>(readPomodoro);

  const commit = useCallback(
    (fn: (s: PomodoroBlob) => PomodoroBlob) => setState(updatePomodoro(fn)),
    [],
  );

  // --- Completion chime ---------------------------------------------
  // Settings are mirrored into a ref so the completion callback, which
  // is created once, plays whatever sound is configured when the period
  // ends rather than when it started.
  const chimeSettingsRef = useRef<{
    sound: PomodoroSoundKey;
    volume: number;
  }>({ sound: "musicbox", volume: 70 });

  const finishIfDue = useCallback(async () => {
    if (!canPlayPomodoroChime()) {
      await new Promise((r) => window.setTimeout(r, UNPRIMED_CLAIM_DELAY_MS));
    }
    const done = await claimCompletionLocked();
    // Resync even when another tab won, or the blob was cleared from
    // Settings in this tab (no storage event), or the countdown would
    // sit at 00:00.
    setState(readPomodoro());
    if (!done || done.lateMs > LATE_CHIME_LIMIT_MS) return;
    const { sound, volume } = chimeSettingsRef.current;
    void playPomodoroChime(sound, volume);
  }, []);

  const now = useCountdownNow(state.endsAt, finishIfDue);

  // A system clock set back mid-period leaves the deadline more than a
  // whole period away, and the card would sit at full length until the
  // clock caught up. Re-anchor it to one full period from now - an
  // absolute value, so every tab that notices writes the same thing.
  useEffect(() => {
    if (state.endsAt === null || state.endsAt - now <= lengthMs(state) + 1000)
      return;
    commit((s) =>
      s.endsAt !== null && s.endsAt - Date.now() > lengthMs(s) + 1000
        ? { ...s, endsAt: Date.now() + lengthMs(s) }
        : s,
    );
  }, [now, state, commit]);

  // The deadline itself, as one timeout armed from a click, a storage
  // event or mount - never from inside another timer. Chrome only
  // throttles hidden tabs to one wake-up a minute for chained timers,
  // so this fires within about a second of the deadline even in a
  // background tab, where the repaint chain above is held back.
  // Re-armed if it wakes before the clock reaches the deadline (timers
  // can run early against Date.now(), and the delay is capped at the
  // browser's 24.8-day maximum).
  useEffect(() => {
    const endsAt = state.endsAt;
    if (endsAt === null) return;
    let live = true;
    let id = 0;
    const arm = () => {
      const delay = Math.max(0, endsAt - Date.now()) + 25;
      id = window.setTimeout(() => {
        void finishIfDue().then(() => {
          if (live && Date.now() < endsAt) arm();
        });
      }, Math.min(delay, 0x7fffffff));
    };
    arm();
    return () => {
      live = false;
      window.clearTimeout(id);
    };
  }, [state.endsAt, finishIfDue]);

  // --- Listen for blob changes from other tabs ---
  // Firefox keeps new-tab pages in the back/forward cache and drops the
  // storage events they miss there, so a page restored by Back re-reads.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === POMODORO_KEY || e.key === null) setState(readPomodoro());
    };
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) setState(readPomodoro());
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  const { isBreak, focusMode } = state;
  const isRunning = state.endsAt !== null;
  const totalSeconds = isBreak ? state.breakOriginal : state.pomodoroOriginal;
  const secondsLeft = Math.ceil(remainingMs(state, now) / 1000);
  const minutesLeft = Math.floor(secondsLeft / 60);
  const progressPercent = 100 * (1 - secondsLeft / totalSeconds);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  // Every mode change - a header click, the edit panel, a period
  // ending, another tab - is announced here, so the edit panel's
  // Focus / Break tab follows the card. The card listens on the same
  // event for the panel's requests, so it skips its own announcement -
  // acting on it could write back a mode another tab just changed.
  const announcingModeRef = useRef(false);
  useEffect(() => {
    announcingModeRef.current = true;
    try {
      window.dispatchEvent(
        new CustomEvent("ghiblify:pomodoro:mode", {
          detail: isBreak ? "break" : "focus",
        }),
      );
    } finally {
      announcingModeRef.current = false;
    }
  }, [isBreak]);

  const startTimer = () => {
    // Open the audio context while this click is still on the stack.
    // Where audio needs a user gesture (the web demo, and possibly some
    // browsers' extension pages), the chime is 25 minutes away - far
    // outside the activation window. It also marks this tab as the one
    // that should claim the completion and chime.
    primePomodoroAudio();
    commit((s) =>
      s.endsAt !== null
        ? s
        : { ...s, endsAt: Date.now() + (pausedMs(s) || lengthMs(s)) },
    );
  };

  const pauseTimer = () => {
    // One clock read for both the check and the time kept, so a pause
    // in the deadline's last millisecond cannot store 0 (read back as a
    // full period).
    const at = Date.now();
    const s = readPomodoro();
    if (s.endsAt !== null && at >= s.endsAt) {
      void finishIfDue();
      return;
    }
    commit((cur) =>
      cur.endsAt === null ? cur : withRemaining(cur, cur.endsAt - at),
    );
  };

  // Checked against the stored blob, not this tab's render: another tab
  // may have started the timer a moment ago.
  const resetTimer = () =>
    commit((s) =>
      s.endsAt !== null
        ? s
        : withLength(
            s,
            (s.isBreak ? DEFAULT_BREAK_MINUTES : DEFAULT_POMODORO_MINUTES) *
              60,
          ),
    );

  const setMinutes = (minutes: number) =>
    commit((s) =>
      s.endsAt !== null
        ? s
        : withLength(s, Math.min(minutes, MAX_MINUTES) * 60),
    );

  // Concentration / focus mode - hides everything else and centers
  // the pomodoro widget. Toggled via a button on the widget; Esc
  // exits. Shared through the blob, so opening a new tab while focus
  // mode is on keeps the user in focus across tabs.
  const setFocusMode = useCallback(
    (next: boolean | ((v: boolean) => boolean)) =>
      commit((s) => {
        const value = typeof next === "function" ? next(s.focusMode) : next;
        return value === s.focusMode ? s : { ...s, focusMode: value };
      }),
    [commit],
  );

  // Toggle the focus-mode body class so app-wide CSS can hide other
  // widgets and dim the background while concentration mode is on.
  useEffect(() => {
    document.body.classList.toggle("pomodoro-focus", focusMode);
    // The edit panel greys its Background control while this is on -
    // the card has no surface to colour in concentration mode.
    window.dispatchEvent(
      new CustomEvent("ghiblify:pomodoro:focus", { detail: focusMode }),
    );
    return () => {
      document.body.classList.remove("pomodoro-focus");
    };
  }, [focusMode]);

  // When Pomodoro unmounts because the user HID the widget, clear
  // focus mode so the body class doesn't get stuck with no Pomodoro
  // to dismiss it from. But when unmount is part of a tab close
  // (beforeunload fired first), leave the persisted flag alone - we
  // want focus mode to carry over to the next new-tab so the user
  // stays focused across tabs.
  useEffect(() => {
    let isUnloading = false;
    const onBeforeUnload = () => {
      isUnloading = true;
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (!isUnloading) {
        document.body.classList.remove("pomodoro-focus");
        updatePomodoro((s) => (s.focusMode ? { ...s, focusMode: false } : s));
      }
    };
  }, []);

  // Esc exits focus mode
  useEffect(() => {
    if (!focusMode) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFocusMode(false);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [focusMode, setFocusMode]);

  // Right-click → "Enter/Exit focus mode" in the widget context menu
  // dispatches this event (Widget.tsx can't reach into Pomodoro's local
  // state directly). Toggle here so the menu item actually does
  // something.
  useEffect(() => {
    const handler = () => setFocusMode((v) => !v);
    window.addEventListener("ghiblify:pomodoro:toggle-focus", handler);
    return () =>
      window.removeEventListener("ghiblify:pomodoro:toggle-focus", handler);
  }, [setFocusMode]);

  // Keep the minutes input on the current period's length whenever it
  // changes from outside the input: a mode switch, a reset, a period
  // ending, another tab.
  useEffect(() => {
    if (!isRunning) setInputValue(String(Math.round(totalSeconds / 60)));
  }, [isRunning, isBreak, totalSeconds]);

  // The card free-resizes from the canvas handle, like todo and notes.
  // Everything inside is sized in container-query units against the
  // card's own width (see Pomodoro.css), so there are no breakpoints
  // to land on - it just scales.
  const { widgets } = useAppContext();
  const {
    width,
    height,
    size,
    opacity,
    sound,
    soundVolume,
    cardColor,
    textColor,
    breakColor,
    breakOpacity,
    breakTextColor,
    blur: focusBlur,
    breakBlur,
    timerImage: imageChoice,
  } = widgets.pomodoro.settings;

  // Changing mode, in one place: the two header labels, and the edit
  // panel's Focus / Break switch, which drives this through
  // `ghiblify:pomodoro:mode` so the card shows the surface being
  // edited. Refused while the timer runs - the header has always
  // refused there, and a colour preview is not a reason to end
  // someone's session. Each mode keeps its own paused time.
  const switchMode = useCallback((toBreak: boolean) => {
    const s = readPomodoro();
    if (s.endsAt !== null || s.isBreak === toBreak) return;
    const next = { ...s, isBreak: toBreak };
    writePomodoro(next);
    setState(next);
  }, []);

  // The edit panel asks for a mode through this event.
  useEffect(() => {
    const onMode = (e: Event) => {
      if (announcingModeRef.current) return;
      const mode = (e as CustomEvent<"focus" | "break">).detail;
      if (mode === "focus" || mode === "break") switchMode(mode === "break");
    };
    window.addEventListener("ghiblify:pomodoro:mode", onMode as EventListener);
    return () =>
      window.removeEventListener(
        "ghiblify:pomodoro:mode",
        onMode as EventListener,
      );
  }, [switchMode]);

  // The break sticker. A specific choice is honoured; "random" (or no
  // choice at all) re-rolls on every mode flip, as it always did.
  const [timerImage, settimerImage] = useState<string>(() =>
    state.isBreak ? pickTimerImage(imageChoice) : "",
  );

  // Re-resolve when the mode flips, and when the setting changes - so
  // picking a character in the edit panel swaps the sticker on screen
  // instead of waiting for the next break.
  useEffect(() => {
    settimerImage(pickTimerImage(imageChoice));
  }, [isBreak, imageChoice]);
  // Keep the completion callback's view of the chime settings current -
  // see chimeSettingsRef above. Validated on the way in because stored
  // settings can predate this feature (undefined) or carry a sound key
  // that no longer exists.
  useEffect(() => {
    chimeSettingsRef.current = {
      sound: isPomodoroSoundKey(sound) ? sound : "musicbox",
      volume: typeof soundVolume === "number" ? soundVolume : 70,
    };
  }, [sound, soundVolume]);
  // Footprint. Width/height are the source of truth.
  //
  // `size` is the retired preset. The schema-8 migration is what
  // actually carries it over (see widgetSurfaceMigration.ts) - it has
  // to be done there, on the stored blob, because by the time settings
  // reach this component they are defaults + blob, and the defaults
  // always supply a numeric width. That makes the fallback below
  // unreachable in practice; it stays only as a guard for a blob that
  // somehow arrives unmigrated, and must not be relied on. Legacy
  // names from an earlier rename ("compact" / "regular") aren't in the
  // map and fall through to the default, which is what they normalised
  // to anyway.
  const legacy =
    typeof size === "string"
      ? POMODORO_LEGACY_DIMS[size as PomodoroSize]
      : undefined;
  const dims = {
    width: typeof width === "number" ? width : (legacy?.width ?? 220),
    height: typeof height === "number" ? height : (legacy?.height ?? 260),
  };

  // Focus mode forces a single static, near-fullscreen layout - the
  // overrides live in Pomodoro.css under `body.pomodoro-focus`, so we
  // must NOT emit the inline width/height (inline styles would beat
  // the focus stylesheet since they have higher CSS priority than
  // non-!important rules).
  return (
    <div
      className={`pomodoro-widget widget-header${
        isBreak ? " break-mode" : ""
      }${
        // A user-picked card colour applies to BOTH modes - the
        // break-mode surface recolor rules skip .custom-card, so the
        // card keeps the chosen colour (and its light text) during
        // breaks. The break progress-bar gradient stays as the mode
        // signal.
        // Each mode has its OWN surface now, so "custom" is decided
        // per mode rather than one flag covering both.
        (isBreak ? typeof breakColor === "string" : typeof cardColor === "string")
          ? " custom-card"
          : ""
      }`}
      style={{
        ...(focusMode
          ? {}
          : { width: `${dims.width}px`, height: `${dims.height}px` }),
        // Focus and break each carry their own alpha; the active mode
        // publishes into the single var the CSS reads.
        ["--pomodoro-opacity" as string]:
          ((isBreak
            ? typeof breakOpacity === "number"
              ? breakOpacity
              : 100
            : typeof opacity === "number"
              ? opacity
              : 100) as number) / 100,
        // Wallpaper blur behind the card, per mode, from the Background
        // row's blur slider - the CSS used to hard-code 30px and ignore
        // this setting.
        ["--pomodoro-blur" as string]:
          ((isBreak
            ? typeof breakBlur === "number"
              ? breakBlur
              : 0
            : typeof focusBlur === "number"
              ? focusBlur
              : 0) as number) / 100,
        ...(() => {
          const colour = isBreak ? breakColor : cardColor;
          const mode = isBreak ? breakTextColor : textColor;
          const out: Record<string, string> = {};
          if (typeof colour === "string") {
            out["--pomodoro-card"] = colour;
            // Ink follows the surface, so a pale card gets dark text
            // instead of the light default.
            const ink = resolveForeground(
              colour,
              isHighlightTextColor(mode) ? mode : "auto",
            );
            out["--pomodoro-ink"] = ink;
            // Most of Pomodoro's text and borders read var(--light)
            // rather than a widget-scoped token, so rebinding it here
            // is what actually makes the digits, labels and controls
            // follow the surface. Scoped to this element, and only
            // while a custom colour is set - the built-in focus and
            // break cards already ship tuned ink.
            out["--light"] = ink;
          } else if (mode === "light") {
            out["--pomodoro-ink"] = "#f7f3ea";
            out["--light"] = "#f7f3ea";
          } else if (mode === "dark") {
            out["--pomodoro-ink"] = "#1f2420";
            out["--light"] = "#1f2420";
          }
          return out;
        })(),
      }}
    >
      <div className="pomodoro-switch-header">
        <h2
          className={isBreak ? "inactive-mode" : "active-mode"}
          style={{ cursor: isRunning ? "not-allowed" : "pointer" }}
          onClick={() => switchMode(false)}
        >
          {t("pomodoro.modeFocus")}
        </h2>
        <h2
          className={isBreak ? "active-mode" : "inactive-mode"}
          style={{ cursor: isRunning ? "not-allowed" : "pointer" }}
          onClick={() => switchMode(true)}
        >
          {t("pomodoro.modeBreak")}
        </h2>
      </div>

      {timerImage &&
        (() => {
          const imageSources: Record<string, string> = {
            "noface.gif":
              "https://giphy.com/stickers/ghibli-spirited-away-youyuan-ZGL0eNpGsmzCWd2q3o",
            "mei.gif":
              "https://giphy.com/stickers/pixel-8bit-sprite-gl2Pu1StPljmi561zN",
            "catbus.gif": "https://mx.pinterest.com/pin/6051780743226023/",
            "chibi.gif": "https://mx.pinterest.com/pin/605452743689055326/",
            "heen.gif": "https://mx.pinterest.com/pin/3377768467345470/",
            "sootsprite.gif": "https://mx.pinterest.com/pin/10344274145706593/",
          };
          const sourceUrl = imageSources[timerImage] || "";
          // Real pause: when the timer isn't running, render the
          // first-frame PNG instead of the GIF so the character
          // actually stops moving. Stills live in the same folder
          // as the GIFs with `-still.png` suffix.
          const stillName = timerImage.replace(/\.gif$/, "-still.png");
          const src = isRunning
            ? assetUrl(`/assets/pomodoro/${timerImage}`)
            : assetUrl(`/assets/pomodoro/${stillName}`);
          return (
            <img
              src={src}
              alt={isBreak ? t("pomodoro.modeBreak") : t("pomodoro.modeFocus")}
              className="timer-image"
              title={sourceUrl}
            />
          );
        })()}
      <div className="timer-display">
        {!isRunning &&
        (secondsLeft === 0 || secondsLeft === totalSeconds) ? (
          <div className="timer-input-row">
            <input
              id="pomodoro-minutes"
              type="number"
              min={1}
              max={MAX_MINUTES}
              value={inputValue}
              placeholder={minutesLeft.toString()}
              onChange={(e) => {
                const val = e.target.value;
                setInputValue(val);
                // A cleared or zero field is a half-typed number, not a
                // zero-length period; blur puts the real length back.
                const num = parseInt(val, 10);
                if (num >= 1) setMinutes(num);
              }}
              onBlur={() =>
                setInputValue(String(Math.round(totalSeconds / 60)))
              }
            />
            <span className="timer-mins-label">{t("pomodoro.minsLabel")}</span>
          </div>
        ) : (
          formatTime(secondsLeft)
        )}
      </div>
      <div className="controls">
        {isRunning ? (
          <Button
            onClick={pauseTimer}
            disabled={!isRunning}
            variant="transparent"
            className="pomodoro-control-btn"
            aria-label={t("pomodoro.pauseAria")}
          >
            <PauseCircleIcon />
            <span>{t("pomodoro.pause")}</span>
          </Button>
        ) : (
          <Button
            onClick={startTimer}
            disabled={isRunning}
            variant="transparent"
            className="pomodoro-control-btn"
            aria-label={t("pomodoro.playAria")}
          >
            <PlayCircleFilledWhiteIcon />
            <span>{t("pomodoro.play")}</span>
          </Button>
        )}
        <Button
          onClick={resetTimer}
          variant="transparent"
          disabled={isRunning}
          className="pomodoro-control-btn pomodoro-control-btn-icon"
          aria-label={t("pomodoro.resetAria")}
          data-tooltip={t("pomodoro.reset")}
        >
          <ReplayCircleFilledIcon />
        </Button>
        <Button
          onClick={() => setFocusMode((f) => !f)}
          variant="transparent"
          className="pomodoro-control-btn pomodoro-control-btn-icon pomodoro-focus-btn"
          aria-label={focusMode ? t("pomodoro.focusAriaExit") : t("pomodoro.focusAriaEnter")}
          aria-pressed={focusMode}
          data-tooltip={focusMode ? t("pomodoro.focusTooltipExit") : t("pomodoro.focusTooltipEnter")}
        >
          {focusMode ? <CloseIcon /> : <CenterFocusStrongIcon />}
        </Button>
      </div>
      <div className="pomodoro-progress-bar-container">
        <div
          className="pomodoro-progress-bar"
          style={{ width: `${progressPercent}%` }}
        />
      </div>
    </div>
  );
};

export default Pomodoro;
