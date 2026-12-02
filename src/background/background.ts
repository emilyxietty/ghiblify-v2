// The extension's background script, for one job: end a Pomodoro period
// that no new tab page is alive to end (the tab moved on to a website,
// or is frozen or asleep), and chime for it.
//
// Pages point the `pomodoro` alarm at the running deadline whenever
// they write it (utils/pomodoroState.ts). chrome.alarms keeps
// wall-clock time and fires on wake after the machine slept through
// the deadline, where a page's setTimeout runs late by the sleep.
//
// Chrome and Edge run this as a service worker, which has no
// localStorage or audio, so it opens an offscreen document to do the
// work. Firefox has no offscreen API and runs this as an event page,
// which has both, so it does the work itself. Either way the claim is
// the pages' own, so whoever reaches the deadline first ends the period
// and the rest stand down.

import { POMODORO_ALARM } from "../utils/pomodoroState";
import { POMODORO_DUE_MESSAGE, chimeDuePeriod } from "./chimeDuePeriod";

const chimeOffscreen = async () => {
  try {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: [
        chrome.offscreen.Reason.AUDIO_PLAYBACK,
        chrome.offscreen.Reason.LOCAL_STORAGE,
      ],
      justification:
        "Play the Pomodoro chime when a period ends with no Ghiblify tab open.",
    });
  } catch {
    /* already open - reuse it */
  }
  try {
    await chrome.runtime.sendMessage({ type: POMODORO_DUE_MESSAGE });
  } finally {
    await chrome.offscreen.closeDocument().catch(() => undefined);
  }
};

const chime = () =>
  typeof chrome.offscreen !== "undefined"
    ? chimeOffscreen()
    : typeof localStorage !== "undefined"
      ? chimeDuePeriod()
      : Promise.resolve();

let running: Promise<void> = Promise.resolve();

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== POMODORO_ALARM) return;
  running = running.then(chime).catch(() => undefined);
});
