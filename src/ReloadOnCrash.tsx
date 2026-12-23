import React from "react";

const KEY = "ghiblify_crash_reload";
const PAUSE_MS = 30_000;

const reloadedLately = (): boolean => {
  const since = Date.now() - Number(sessionStorage.getItem(KEY) ?? 0);
  return since >= 0 && since < PAUSE_MS;
};

interface ReloadOnCrashProps {
  children: React.ReactNode;
}

/** Reloads the page when the app crashes, instead of leaving it blank. The
 *  usual cause is a tab that was open while `dist/` was rebuilt: output names
 *  have no hash, so its old bundle loads the new edit panel or dialog and the
 *  two don't match. Never twice in quick succession, so a crash on startup
 *  cannot loop. */
export class ReloadOnCrash extends React.Component<
  ReloadOnCrashProps,
  { crashed: boolean }
> {
  state = { crashed: false };

  static getDerivedStateFromError() {
    return { crashed: true };
  }

  componentDidCatch() {
    try {
      if (reloadedLately()) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      return;
    }
    window.location.reload();
  }

  render() {
    return this.state.crashed ? null : this.props.children;
  }
}
