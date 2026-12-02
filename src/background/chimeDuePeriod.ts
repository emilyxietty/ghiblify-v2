import {
  LATE_CHIME_LIMIT_MS,
  claimCompletionLocked,
  readPomodoro,
} from "../utils/pomodoroState";
import {
  POMODORO_CHIME_TAIL_MS,
  playPomodoroChime,
  resolvePomodoroChime,
  type PomodoroChimeSettings,
} from "../utils/pomodoroChime";

/** Sent by the service worker to the offscreen document when the
 *  Pomodoro alarm fires. */
export const POMODORO_DUE_MESSAGE = "ghiblify:pomodoro:due";

/** An alarm can wake a moment before Date.now() reaches the deadline.
 *  A deadline this close is waited out; anything further off means the
 *  timer changed since the alarm was set, and the page that changed it
 *  re-armed the alarm. Kept under the 30 s Chrome gives a silent
 *  audio offscreen document before closing it. */
const EARLY_WAKE_LIMIT_MS = 20_000;

/** The Pomodoro widget's stored entry, from the widget blob's
 *  localStorage mirror (`ghiblify_widgets` in AppContext, which stores
 *  only diffs from the defaults). Read at the deadline, like the page. */
const readPomodoroWidget = (): {
  visible?: unknown;
  settings?: { sound?: unknown; soundVolume?: unknown };
} => {
  try {
    return (
      JSON.parse(localStorage.getItem("ghiblify_widgets") ?? "null")
        ?.pomodoro ?? {}
    );
  } catch {
    return {};
  }
};

const readChimeSettings = (
  settings: { sound?: unknown; soundVolume?: unknown } | undefined,
): PomodoroChimeSettings =>
  resolvePomodoroChime(settings?.sound, settings?.soundVolume);

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** End the running period from a background context and ring for it,
 *  through the same exactly-once claim the pages use: a page that
 *  claimed first leaves nothing to do here. Resolves after the chime
 *  has rung out, so the caller can close the document playing it. */
export const chimeDuePeriod = async (): Promise<void> => {
  const { endsAt } = readPomodoro();
  if (endsAt === null) return;
  // A hidden widget never rang before there was a background chime, and
  // still does not: its period is left for the card to finish when it
  // is shown again. Pomodoro is hidden by default, so only an explicit
  // `visible: true` in the diff blob means it is on screen.
  const widget = readPomodoroWidget();
  if (widget.visible !== true) return;
  const wait = endsAt - Date.now();
  if (wait > EARLY_WAKE_LIMIT_MS) return;
  if (wait > 0) await sleep(wait + 25);
  const done = await claimCompletionLocked();
  if (!done || done.lateMs > LATE_CHIME_LIMIT_MS) return;
  const { sound, volume } = readChimeSettings(readPomodoroWidget().settings);
  if (await playPomodoroChime(sound, volume)) await sleep(POMODORO_CHIME_TAIL_MS);
};
