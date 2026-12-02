// The extension's background script, for one job: end a Pomodoro period
// that no new tab page is alive to end (the tab moved on to a website,
// or is frozen or asleep), and chime for it.
//
// Pages point the `pomodoro` alarm at the running deadline whenever
// they write it (utils/pomodoroState.ts). On Chrome and Edge the alarm
// keeps wall-clock time and fires on wake after the machine slept
// through the deadline, where a page's setTimeout runs late by the
// sleep. Firefox alarms count only awake time and do not survive a
// browser restart, so there a sleep past the deadline still ends the
// period late (silently, past two minutes), and the alarm is re-armed
// below when Firefox starts.
//
// Chrome and Edge run this as a service worker, which has no
// localStorage or audio, so it opens an offscreen document to do the
// work. Firefox has no offscreen API and runs this as an event page,
// which has both, so it does the work itself. Either way the claim is
// the pages' own, so whoever reaches the deadline first ends the period
// and the rest stand down.

import {
  POMODORO_ALARM,
  POMODORO_SYNC_MESSAGE,
  syncPomodoroAlarmFromBackground,
} from "../utils/pomodoroState";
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

// Firefox's event page can read the timer, so it re-arms the alarm that
// a browser restart or an extension update dropped, instead of waiting
// for the next new tab, and sets it for private-window pages, which
// leave that to it (see syncPomodoroAlarm). Never in Chrome's service
// worker: with no localStorage it would read an idle timer and clear a
// live alarm.
if (
  typeof chrome.offscreen === "undefined" &&
  typeof localStorage !== "undefined"
) {
  const rearm = () => syncPomodoroAlarmFromBackground();
  chrome.runtime.onStartup.addListener(rearm);
  chrome.runtime.onInstalled.addListener(rearm);
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === POMODORO_SYNC_MESSAGE) rearm();
  });
}
