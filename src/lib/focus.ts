/** Pomodoro state machine. Pure, so the server and the tests share it; the server is the only one that applies it. */
export type FocusMode = "FOCUS" | "SHORT" | "LONG";
export type TimerCore = {
  mode: FocusMode; status: "IDLE" | "RUNNING" | "PAUSED"; durationSec: number; remainingSec: number;
  startedAt: Date | null; sessionStartedAt: Date | null; round: number;
  focusMin: number; shortMin: number; longMin: number; longEvery: number;
};
export type Finished = { mode: FocusMode; plannedSec: number; spentSec: number; completed: boolean; startedAt: Date; endedAt: Date };

/** Shorter partial sessions are not worth keeping in the history. */
export const MIN_PARTIAL_SEC = 60;

export const modeSeconds = (t: Pick<TimerCore, "focusMin" | "shortMin" | "longMin">, m: FocusMode) => (m === "FOCUS" ? t.focusMin : m === "SHORT" ? t.shortMin : t.longMin) * 60;

/** Milliseconds left right now, computed from timestamps so sleep, throttled tabs and restarts do not matter. */
export function remainingMs(t: TimerCore, now = new Date()) {
  const base = t.remainingSec * 1000;
  return t.status === "RUNNING" && t.startedAt ? Math.max(0, base - (now.getTime() - t.startedAt.getTime())) : base;
}

function idle(t: TimerCore, mode: FocusMode, round: number): Partial<TimerCore> {
  const s = modeSeconds(t, mode);
  return { mode, round, status: "IDLE", durationSec: s, remainingSec: s, startedAt: null, sessionStartedAt: null };
}

export function start(t: TimerCore, now = new Date()): Partial<TimerCore> {
  return { status: "RUNNING", startedAt: now, sessionStartedAt: t.sessionStartedAt ?? now };
}

export function pause(t: TimerCore, now = new Date()): Partial<TimerCore> {
  return { status: "PAUSED", remainingSec: Math.ceil(remainingMs(t, now) / 1000), startedAt: null };
}

/** After a finished focus session comes a break; every `longEvery`th one is long. After a break comes focus. */
export function advance(t: TimerCore, completed: boolean): Partial<TimerCore> {
  if (t.mode !== "FOCUS") return idle(t, "FOCUS", t.mode === "LONG" ? 0 : t.round);
  const round = completed ? t.round + 1 : t.round;
  return idle(t, completed && round % t.longEvery === 0 ? "LONG" : "SHORT", round);
}

/** The session that has run out, or null while time is left. It ended when the clock reached zero, not when we looked. */
export function finished(t: TimerCore, now = new Date()): Finished | null {
  if (t.status !== "RUNNING" || !t.startedAt || remainingMs(t, now) > 0) return null;
  return { mode: t.mode, plannedSec: t.durationSec, spentSec: t.durationSec, completed: true, startedAt: t.sessionStartedAt ?? t.startedAt, endedAt: new Date(t.startedAt.getTime() + t.remainingSec * 1000) };
}

/** What to record when the student stops early (reset or skip). */
export function partial(t: TimerCore, now = new Date()): Finished | null {
  const spent = t.durationSec - Math.ceil(remainingMs(t, now) / 1000);
  if (!t.sessionStartedAt || spent < MIN_PARTIAL_SEC) return null;
  return { mode: t.mode, plannedSec: t.durationSec, spentSec: spent, completed: false, startedAt: t.sessionStartedAt, endedAt: now };
}

export const resetTimer = (t: TimerCore) => idle(t, t.mode, t.round);
export const switchMode = (t: TimerCore, m: FocusMode) => idle(t, m, t.round);
