import "server-only";
import { db } from "./db";
import { ACHIEVEMENTS, MAX_REVISIONS, xpTotal, type Activity, type Facts } from "./xp";
import type { SubjectView } from "./queries";
import { istDay, startOfIstDay } from "./utils";

export async function activityFor(userId: string): Promise<Activity & { focusSessions: number; focusSec: number; bySubject: Record<string, number>; hardSolved: number; arenaBest: number }> {
  const [solved, tried, topics, mastered, focus, mocks, challenges, arena] = await Promise.all([
    db.attempt.groupBy({ by: ["questionId"], where: { userId, isCorrect: true } }),
    db.attempt.groupBy({ by: ["questionId"], where: { userId } }),
    db.topicProgress.findMany({ where: { userId }, select: { notesCompletedAt: true, revisedCount: true } }),
    db.reviewCard.count({ where: { userId, mark: "MASTERED" } }),
    db.focusSession.groupBy({ by: ["completed"], where: { userId, mode: "FOCUS" }, _sum: { spentSec: true }, _count: true }),
    db.mockAttempt.count({ where: { userId, status: "SUBMITTED" } }),
    db.attempt.groupBy({ by: ["questionId"], where: { userId, isCorrect: true, context: "CHALLENGE" } }),
    db.arenaRun.aggregate({ where: { userId, endedAt: { not: null } }, _max: { correct: true } }),
  ]);
  const kinds = await db.question.findMany({ where: { id: { in: solved.map((s) => s.questionId) } }, select: { level: true, subject: { select: { slug: true } } } });
  const bySubject: Record<string, number> = {};
  for (const q of kinds) bySubject[q.subject.slug] = (bySubject[q.subject.slug] ?? 0) + 1;
  const done = focus.find((f) => f.completed);
  return {
    solved: solved.length, triedOnly: tried.length - solved.length, notesDone: topics.filter((t) => t.notesCompletedAt).length,
    revisions: topics.reduce((a, t) => a + Math.min(MAX_REVISIONS, t.revisedCount), 0), mastered, mocks, challenges: challenges.length, bySubject, hardSolved: kinds.filter((q) => (q.level ?? 0) >= 4).length, arenaBest: arena._max.correct ?? 0,
    // XP counts finished sessions only; study time counts every minute
    focusMinutes: Math.floor((done?._sum.spentSec ?? 0) / 60), focusSessions: done?._count ?? 0,
    focusSec: focus.reduce((a, f) => a + (f._sum.spentSec ?? 0), 0),
  };
}

export async function xpFor(userId: string) {
  return xpTotal(await activityFor(userId));
}

/** Saves newly earned achievements and returns all of them with progress. */
export async function achievementsFor(userId: string, facts: Facts) {
  const earned = ACHIEVEMENTS.filter((a) => a.value(facts) >= a.goal);
  if (earned.length) await db.userAchievement.createMany({ data: earned.map((a) => ({ userId, key: a.key })), skipDuplicates: true });
  const rows = new Map((await db.userAchievement.findMany({ where: { userId } })).map((r) => [r.key, r]));
  return ACHIEVEMENTS.map((a) => ({ key: a.key, title: a.title, text: a.text, goal: a.goal, value: Math.min(a.goal, a.value(facts)), unlocked: rows.has(a.key), isNew: rows.has(a.key) && !rows.get(a.key)!.seenAt }));
}

export const chaptersDone = (subjects: SubjectView[]) => subjects.reduce((n, s) => n + s.chapters.filter((c) => c.topics.length > 0 && c.studiedPct === 100).length, 0);

/** The last seven IST days, oldest first. */
export async function weekFor(userId: string) {
  const since = new Date(startOfIstDay().getTime() - 6 * 86400_000);
  const [attempts, focus] = await Promise.all([
    db.attempt.findMany({ where: { userId, createdAt: { gte: since } }, select: { createdAt: true, isCorrect: true } }),
    db.focusSession.findMany({ where: { userId, mode: "FOCUS", endedAt: { gte: since } }, select: { endedAt: true, spentSec: true } }),
  ]);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(since.getTime() + i * 86400_000), key = istDay(d);
    const a = attempts.filter((x) => istDay(x.createdAt) === key);
    return {
      day: d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "Asia/Kolkata" }), questions: a.length, correct: a.filter((x) => x.isCorrect).length,
      minutes: Math.round(focus.filter((x) => istDay(x.endedAt) === key).reduce((s, x) => s + x.spentSec, 0) / 60),
    };
  });
}
