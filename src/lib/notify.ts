import "server-only";
import { db } from "./db";
import { daysBetween, istDay, startOfIstDay } from "./utils";

type Note = { key: string; kind: string; title: string; body?: string; href?: string };
/** `key` names the event, so telling the same student twice does nothing. */
export const notify = (userId: string, notes: Note[]) => (notes.length ? db.notification.createMany({ data: notes.map((n) => ({ ...n, userId })), skipDuplicates: true }) : null);

const checked = new Map<string, number>();
/** Looks for things worth telling this student. Runs on page views, at most every ten minutes each, so no scheduler is needed. */
export async function refreshNotes(userId: string) {
  const now = new Date(), day = istDay();
  if ((checked.get(userId) ?? 0) > now.getTime() - 600_000) return;
  checked.set(userId, now.getTime());
  if (checked.size > 5000) checked.clear();
  const soon = new Date(now.getTime() + 86400_000);
  const [cards, mistakes, tests, dpps, plan, awards] = await Promise.all([
    db.reviewCard.count({ where: { userId, dueAt: { lte: now }, OR: [{ mark: null }, { mark: "REVISION" }] } }),
    db.mistakeEntry.count({ where: { userId, resolved: false, nextReviewAt: { lte: now } } }),
    db.mockExam.findMany({ where: { publishStatus: "PUBLISHED", ownerId: null, series: { notIn: ["DAILY", "SUBJECT", "DPP"] }, opensAt: { not: null, lte: soon }, closesAt: { gt: now }, attempts: { none: { userId } } }, select: { id: true, title: true, opensAt: true }, take: 5 }),
    db.mockExam.count({ where: { publishStatus: "PUBLISHED", series: "DPP", opensAt: { lte: now }, closesAt: { gt: now }, attempts: { none: { userId } } } }),
    db.studyPlan.findFirst({ where: { userId, active: true }, select: { id: true, startDate: true } }),
    db.userAchievement.findMany({ where: { userId, unlockedAt: { gte: new Date(now.getTime() - 2 * 86400_000) } }, select: { key: true } }),
  ]);
  const missed = plan ? await db.planTask.count({ where: { planId: plan.id, completedAt: null, kind: { not: "BUFFER" }, day: { lt: daysBetween(startOfIstDay(plan.startDate), startOfIstDay()) + 1 } } }) : 0;
  const { ACHIEVEMENTS } = await import("./xp");
  await notify(userId, [
    ...(cards + mistakes >= 5 ? [{ key: `due:${day}`, kind: "REVISION", title: `${cards + mistakes} reviews are due`, body: `${cards} flashcards and ${mistakes} mistakes.`, href: "/revision" }] : []),
    ...tests.map((t) => ({ key: `test:${t.id}`, kind: "TEST", title: t.opensAt! <= now ? `${t.title} is open` : `${t.title} opens within a day`, href: "/exams" })),
    ...(dpps ? [{ key: `dpp:${day}`, kind: "TEST", title: dpps === 1 ? "A DPP is open today" : `${dpps} DPPs are open today`, href: "/exams#dpp" }] : []),
    ...(missed >= 3 ? [{ key: `plan:${day}`, kind: "PLAN", title: `${missed} plan tasks were missed`, body: "Move them to free days in one step.", href: "/plan" }] : []),
    ...awards.flatMap((a) => { const x = ACHIEVEMENTS.find((y) => y.key === a.key); return x ? [{ key: `award:${a.key}`, kind: "AWARD", title: `Badge earned: ${x.title}`, body: x.text, href: "/challenges#badges" }] : []; }),
  ]);
}
