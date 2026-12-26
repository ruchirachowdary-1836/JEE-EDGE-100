import "server-only";
import { db } from "./db";
import { chapterScores, masteryFor } from "./learn";
import { notify } from "./notify";
import { daysBetween, istDay, startOfIstDay } from "./utils";

const activePlan = (userId: string) => db.studyPlan.findFirst({ where: { userId, active: true }, include: { tasks: true } });
type Active = NonNullable<Awaited<ReturnType<typeof activePlan>>>;
export const planDayOf = (startDate: Date, when = startOfIstDay()) => daysBetween(startOfIstDay(startDate), when) + 1;

/** Puts missed tasks on coming days, buffer days first, without filling any day beyond 125% of the daily budget. */
export async function recoverMissed(plan: Active) {
  const today = planDayOf(plan.startDate), lastDay = Math.max(...plan.tasks.map((t) => t.day));
  const missed = plan.tasks.filter((t) => t.day < today && !t.completedAt && t.kind !== "BUFFER").sort((a, b) => a.day - b.day);
  if (!missed.length) return { moved: 0 };
  const budget = plan.dailyHours * 60, load: Record<number, number> = {};
  for (const t of plan.tasks) if (t.day >= today && !t.completedAt) load[t.day] = (load[t.day] ?? 0) + (t.kind === "BUFFER" ? 0 : t.minutes);
  const bufferDays = [...new Set(plan.tasks.filter((t) => t.kind === "BUFFER" && t.day >= today).map((t) => t.day))].sort((a, b) => a - b);
  const candidates = [...bufferDays, ...Array.from({ length: Math.max(0, lastDay - today - 1) }, (_, i) => today + i)].filter((d) => d < lastDay - 1);
  let moved = 0;
  for (const t of missed) {
    const day = candidates.find((d) => (load[d] ?? 0) + t.minutes <= budget * 1.25);
    if (day === undefined) break;
    load[day] = (load[day] ?? 0) + t.minutes;
    await db.planTask.update({ where: { id: t.id }, data: { day, rescheduledFrom: t.rescheduledFrom ?? t.day } });
    moved++;
  }
  return { moved, unplaced: missed.length - moved };
}

/** Points the coming week's unfinished practice at the weakest chapters. Study, tests and revision stay where they are. */
export async function aimAtWeak(userId: string, plan: Active) {
  const today = planDayOf(plan.startDate);
  const weak = [...chapterScores(await masteryFor(userId)).values()].filter((c) => c.tried >= 4 && c.score < 65).sort((a, b) => a.score / a.planWeight - b.score / b.planWeight);
  if (!weak.length) return { changed: 0 };
  const ids = new Map((await db.chapter.findMany({ where: { slug: { in: weak.map((c) => c.slug) } }, select: { id: true, slug: true } })).map((c) => [c.slug, c.id]));
  const next = plan.tasks.filter((t) => t.kind === "PRACTICE" && !t.completedAt && t.day > today && t.day <= today + 7).sort((a, b) => a.day - b.day);
  let changed = 0;
  for (const [i, t] of next.entries()) {
    const c = weak[i % weak.length], title = `Weak chapter: ${c.name}`;
    if (t.title === title) continue;
    await db.planTask.update({ where: { id: t.id }, data: { chapterId: ids.get(c.slug), title, detail: `Your score here is ${c.score}. Start with the recovery lessons in your Learning Path, then practise.` } });
    changed++;
  }
  return { changed, chapters: weak.slice(0, next.length).map((c) => c.name) };
}

/** Once a day, for students who left automatic changes on: moves missed tasks and re-aims practice, and says what it did. */
export async function autoAdjust(userId: string) {
  const head = await db.studyPlan.findFirst({ where: { userId, active: true }, select: { id: true, adjustedAt: true, startDate: true, basis: true } });
  if (!head || !(head.basis as { auto?: boolean } | null)?.auto || istDay(head.adjustedAt ?? head.startDate) === istDay()) return;
  // claimed first, so two open tabs cannot both do it
  const won = await db.studyPlan.updateMany({ where: { id: head.id, adjustedAt: head.adjustedAt }, data: { adjustedAt: new Date() } });
  if (!won.count) return;
  const plan = await activePlan(userId);
  if (!plan?.tasks.length) return;
  const a = await recoverMissed(plan), b = await aimAtWeak(userId, plan);
  if (a.moved || b.changed) await notify(userId, [{ key: `plan-auto:${istDay()}`, kind: "PLAN", title: "Your plan was adjusted", body: [a.moved && `${a.moved} missed task${a.moved === 1 ? "" : "s"} moved to later days.`, b.changed && `${b.changed} practice task${b.changed === 1 ? "" : "s"} now aim at weak chapters.`].filter(Boolean).join(" "), href: "/plan" }]);
}

/** The last seven days of a plan against what was done. */
export async function weekReport(userId: string) {
  const since = new Date(startOfIstDay().getTime() - 6 * 86400_000), before = new Date(since.getTime() - 7 * 86400_000);
  const count = (from: Date, to: Date) => Promise.all([
    db.attempt.groupBy({ by: ["isCorrect"], where: { userId, createdAt: { gte: from, lt: to } }, _count: true }),
    db.focusSession.aggregate({ where: { userId, mode: "FOCUS", endedAt: { gte: from, lt: to } }, _sum: { spentSec: true } }),
    db.reviewCard.count({ where: { userId, lastReviewedAt: { gte: from, lt: to } } }),
    db.mockAttempt.count({ where: { userId, status: "SUBMITTED", submittedAt: { gte: from, lt: to } } }),
    db.topicProgress.count({ where: { userId, notesCompletedAt: { gte: from, lt: to } } }),
  ]).then(([a, f, cards, tests, notes]) => { const n = a.reduce((x, r) => x + r._count, 0), ok = a.find((r) => r.isCorrect)?._count ?? 0; return { questions: n, accuracy: n ? Math.round((ok / n) * 100) : null, minutes: Math.round((f._sum.spentSec ?? 0) / 60), cards, tests, notes }; });
  const plan = await db.studyPlan.findFirst({ where: { userId, active: true }, select: { id: true, startDate: true } }), end = new Date(Date.now() + 60_000);
  const today = plan ? planDayOf(plan.startDate) : 0;
  const tasks = plan ? await db.planTask.findMany({ where: { planId: plan.id, kind: { not: "BUFFER" }, day: { gte: Math.max(1, today - 6), lte: today } }, select: { completedAt: true } }) : [];
  const [now, last] = await Promise.all([count(since, end), count(before, since)]);
  return { now, last, planned: tasks.length, finished: tasks.filter((t) => t.completedAt).length };
}
