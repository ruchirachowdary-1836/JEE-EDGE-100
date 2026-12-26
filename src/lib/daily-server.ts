import "server-only";
import { db } from "./db";
import { HttpError } from "./auth";
import { additions, draftDay } from "./daily";
import { masteryFor, recoveryList, type TopicMastery } from "./learn";
import { daysBetween, istDay, startOfIstDay } from "./utils";

export type DailyView = { id: string; kind: string; title: string; detail: string; href: string; minutes: number; goal: number; value: number; done: boolean; byHand: boolean; movedFrom: string | null };

async function facts(userId: string, topics?: TopicMastery[]) {
  const now = new Date(), start = startOfIstDay();
  const [dueCards, dueMistakes, mastery, plan, test, profile] = await Promise.all([
    db.reviewCard.count({ where: { userId, dueAt: { lte: now }, OR: [{ mark: null }, { mark: "REVISION" }] } }),
    db.mistakeEntry.count({ where: { userId, resolved: false, nextReviewAt: { lte: now } } }),
    topics ?? masteryFor(userId),
    db.studyPlan.findFirst({ where: { userId, active: true }, select: { id: true, startDate: true } }),
    db.mockExam.findFirst({ where: { publishStatus: "PUBLISHED", series: "DAILY", opensAt: { lte: now }, closesAt: { gt: now }, attempts: { none: { userId } } }, select: { id: true, title: true, durationMin: true } }),
    db.studentProfile.findUnique({ where: { userId }, select: { dailyQuestionTarget: true, prepLevel: true } }),
  ]);
  const planTasks = plan ? await db.planTask.findMany({ where: { planId: plan.id, day: daysBetween(startOfIstDay(plan.startDate), start) + 1, completedAt: null }, include: { chapter: { select: { slug: true } } } }) : [];
  return {
    dueCards, dueMistakes, level: profile?.prepLevel ?? "INTERMEDIATE", questionTarget: profile?.dailyQuestionTarget ?? 60,
    weak: recoveryList(mastery).map((t) => ({ id: t.id, slug: t.slug, name: t.name, score: t.mastery.score, wrong: t.wrongRecently })),
    plan: planTasks.map((t) => ({ id: t.id, title: t.title, detail: t.detail, kind: t.kind, minutes: t.minutes, chapterSlug: t.chapter?.slug ?? null })),
    test: test && { id: test.id, title: test.title, minutes: test.durationMin },
  };
}

/** Today's tasks with progress counted from saved work. New needs are added during the day; finished ones tick themselves. */
export async function dailyFor(userId: string, topics?: TopicMastery[]): Promise<DailyView[]> {
  const day = istDay(), since = startOfIstDay();
  const [have, f] = await Promise.all([db.dailyTask.findMany({ where: { userId, day }, select: { key: true, kind: true } }), facts(userId, topics)]);
  const fresh = additions(have, draftDay(f));
  if (fresh.length) await db.dailyTask.createMany({ data: fresh.map((t) => ({ ...t, userId, day })), skipDuplicates: true });
  const rows = await db.dailyTask.findMany({ where: { userId, day, movedTo: null }, orderBy: [{ order: "asc" }, { createdAt: "asc" }] });
  const [cards, fixed, answers, tests, planDone] = await Promise.all([
    db.reviewCard.count({ where: { userId, lastReviewedAt: { gte: since } } }),
    db.attempt.groupBy({ by: ["questionId"], where: { userId, context: "REVISION", createdAt: { gte: since } } }),
    db.attempt.findMany({ where: { userId, createdAt: { gte: since } }, distinct: ["questionId"], select: { question: { select: { topicId: true } } } }),
    db.mockAttempt.findMany({ where: { userId, status: "SUBMITTED", submittedAt: { gte: since } }, select: { mockExamId: true } }),
    db.planTask.findMany({ where: { id: { in: rows.flatMap((r) => (r.kind === "PLAN" && r.refId ? [r.refId] : [])) } }, select: { id: true, completedAt: true } }),
  ]);
  return rows.map((r) => {
    const value = r.kind === "REVISION" ? cards : r.kind === "MISTAKES" ? fixed.length : r.kind === "QUESTIONS" ? answers.length : r.kind === "WEAK" ? answers.filter((a) => a.question.topicId === r.refId).length : r.kind === "TEST" ? tests.filter((t) => t.mockExamId === r.refId).length : 0;
    const planned = r.kind === "PLAN" && !!planDone.find((p) => p.id === r.refId)?.completedAt, met = r.goal > 0 && value >= r.goal;
    return { id: r.id, kind: r.kind, title: r.title, detail: r.detail, href: r.href, minutes: r.minutes, goal: r.goal, value: Math.min(r.goal, value), done: met || planned || !!r.completedAt, byHand: !met, movedFrom: r.movedFrom };
  });
}

async function own(userId: string, id: string) {
  const t = await db.dailyTask.findUnique({ where: { id } });
  if (!t || t.userId !== userId) throw new HttpError(404, "Task not found.");
  if (t.movedTo) throw new HttpError(409, "This task was moved to another day.");
  return t;
}
export async function tickDaily(userId: string, id: string, done: boolean) {
  const t = await own(userId, id), completedAt = done ? new Date() : null;
  await db.$transaction([
    db.dailyTask.update({ where: { id }, data: { completedAt } }),
    // a task from the study plan is the same task on both pages
    ...(t.kind === "PLAN" && t.refId ? [db.planTask.updateMany({ where: { id: t.refId, plan: { userId } }, data: { completedAt } })] : []),
  ]);
}
export const MOVE_DAYS = 14;
export async function moveDaily(userId: string, id: string, to: string) {
  const t = await own(userId, id), ahead = Math.round((startOfIstDay(new Date(`${to}T12:00:00+05:30`)).getTime() - startOfIstDay().getTime()) / 86400_000);
  if (!(ahead >= 1 && ahead <= MOVE_DAYS)) throw new HttpError(400, `Choose a day from tomorrow up to ${MOVE_DAYS} days ahead.`);
  if (t.completedAt) throw new HttpError(409, "This task is already done.");
  if (t.kind === "TEST") throw new HttpError(409, "This test closes tonight, so it cannot be moved.");
  const { id: _, createdAt: __, ...copy } = t;
  await db.$transaction(async (tx) => {
    await tx.dailyTask.update({ where: { id }, data: { movedTo: to } });
    await tx.dailyTask.upsert({ where: { userId_day_key: { userId, day: to, key: t.key } }, create: { ...copy, day: to, movedFrom: t.movedFrom ?? t.day }, update: { movedTo: null, movedFrom: t.movedFrom ?? t.day } });
    if (t.kind === "PLAN" && t.refId) {
      const p = await tx.planTask.findUnique({ where: { id: t.refId }, include: { plan: true } });
      if (p && p.plan.userId === userId) await tx.planTask.update({ where: { id: p.id }, data: { day: daysBetween(startOfIstDay(p.plan.startDate), startOfIstDay(new Date(`${to}T12:00:00+05:30`))) + 1, rescheduledFrom: p.rescheduledFrom ?? p.day } });
    }
  });
}
