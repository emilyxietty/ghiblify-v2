// Chrome/Edge offscreen document (offscreen.html). The service worker
// opens it when the Pomodoro alarm fires, because a worker has neither
// localStorage, where the timer lives, nor audio output. It shares the
// new tab pages' origin, so it reads the same blob and Web Lock.

import { POMODORO_DUE_MESSAGE, chimeDuePeriod } from "./chimeDuePeriod";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== POMODORO_DUE_MESSAGE) return;
  void chimeDuePeriod()
    .catch(() => undefined)
    .finally(() => sendResponse(true));
  return true;
});
