import "server-only";
import type { FocusTimer, Prisma } from "@prisma/client";
import { db } from "./db";
import { HttpError } from "./auth";
import { advance, finished, remainingMs, start, type Finished, type TimerCore } from "./focus";
import { logEvent } from "./progress";
import { startOfIstDay } from "./utils";

/**
 * Saves a change, and the session it ends, in one transaction. The version check makes a second tab's
 * request for the same step fail instead of recording the session twice.
 */
export async function commit(t: FocusTimer, data: Partial<TimerCore> & Prisma.FocusTimerUpdateManyMutationInput, session?: Finished | null) {
  const ok = await db.$transaction(async (tx) => {
    const { count } = await tx.focusTimer.updateMany({ where: { userId: t.userId, version: t.version }, data: { ...data, version: { increment: 1 } } });
    if (!count) return false;
    if (session) await tx.focusSession.create({ data: { userId: t.userId, ...session } });
    return true;
  });
  if (ok && session?.mode === "FOCUS") await logEvent(t.userId, "FOCUS", `${Math.max(1, Math.round(session.spentSec / 60))} min focus session`, "/focus");
  return ok;
}

export const loadTimer = (userId: string) => db.focusTimer.upsert({ where: { userId }, create: { userId }, update: {} });

/** Records a session that ran out, even if it did so while every tab was closed. */
export async function settle(t: FocusTimer, continueNow = false): Promise<{ timer: FocusTimer; done: Finished | null }> {
  const now = new Date(), done = finished(t, now);
  if (!done) return { timer: t, done: null };
  const next = advance(t, true);
  const ok = await commit(t, continueNow && t.autoStart ? { ...next, ...start({ ...t, ...next } as TimerCore, now) } : next, done);
  return { timer: await loadTimer(t.userId), done: ok ? done : null };
}

export async function focusView(t: FocusTimer) {
  const since = startOfIstDay(), where = { userId: t.userId, mode: "FOCUS" as const };
  const [today, all, history] = await Promise.all([
    db.focusSession.groupBy({ by: ["completed"], where: { ...where, endedAt: { gte: since } }, _sum: { spentSec: true }, _count: true }),
    db.focusSession.groupBy({ by: ["completed"], where, _sum: { spentSec: true }, _count: true }),
    db.focusSession.findMany({ where: { userId: t.userId }, orderBy: { endedAt: "desc" }, take: 12 }),
  ]);
  const sum = (g: typeof all) => ({ seconds: g.reduce((a, x) => a + (x._sum.spentSec ?? 0), 0), sessions: g.find((x) => x.completed)?._count ?? 0 });
  return {
    timer: {
      mode: t.mode, status: t.status, durationSec: t.durationSec, remainingMs: remainingMs(t), round: t.round,
      focusMin: t.focusMin, shortMin: t.shortMin, longMin: t.longMin, longEvery: t.longEvery, autoStart: t.autoStart, sound: t.sound,
    },
    today: sum(today), total: sum(all),
    history: history.map((h) => ({ id: h.id, mode: h.mode, spentSec: h.spentSec, completed: h.completed, endedAt: h.endedAt.toISOString() })),
  };
}
export type FocusView = Awaited<ReturnType<typeof focusView>>;

export function conflict(): never {
  throw new HttpError(409, "The timer changed in another tab.");
}
