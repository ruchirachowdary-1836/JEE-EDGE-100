import "server-only";
import { db } from "./db";
import { pickSeeded } from "./pick";
import { isSample } from "./sample";
import { boardName, weekStart } from "./series";
import { istDay, startOfIstDay } from "./utils";
import { QUESTION_PUBLIC_SELECT } from "./questions";

const WEEK = 7 * 86400_000;
export const weekOpens = (day = istDay()) => new Date(`${weekStart(day)}T00:00:00+05:30`);

/** Five questions a day and ten harder ones a week, the same for every student. */
async function sets() {
  const day = istDay(), week = weekStart(day);
  const pool = await db.question.findMany({ where: { publishStatus: "PUBLISHED", reserved: false, level: { not: null }, type: { in: ["MCQ", "NUMERICAL"] } }, select: { id: true, level: true, subject: { select: { slug: true } } }, orderBy: { id: "asc" } });
  const from = (s: string, lo: number, hi: number, n: number, key: string) => pickSeeded(pool.filter((q) => q.subject.slug === s && q.level! >= lo && q.level! <= hi), n, key).map((q) => q.id);
  const extra = ["physics", "chemistry", "mathematics"];
  const turn = Math.round(startOfIstDay().getTime() / 86400_000) % 3;
  const weekTurn = Math.round(weekOpens().getTime() / WEEK) % 3;
  // the weekly set is fixed first, so it cannot change when the day does
  const weekly = extra.flatMap((s, i) => from(s, 4, 5, i === weekTurn ? 4 : 3, `challenge-week:${week}:${s}`));
  const daily = extra.flatMap((s, i) => from(s, 2, 4, 20, `challenge:${day}:${s}`).filter((id) => !weekly.includes(id)).slice(0, i === turn ? 1 : 2));
  return { daily, weekly };
}
let memo: { key: string; at: number; value: Awaited<ReturnType<typeof sets>> } | null = null;
export async function challengeSets() {
  const key = istDay();
  if (memo?.key === key && Date.now() - memo.at < 3600_000) return memo.value;
  memo = { key, at: Date.now(), value: await sets() };
  return memo.value;
}
export async function inChallenge(id: string) {
  const s = await challengeSets();
  return s.daily.includes(id) || s.weekly.includes(id);
}

/** A set with this student's first answers inside its window. */
export async function challengeFor(userId: string, kind: "daily" | "weekly") {
  const ids = (await challengeSets())[kind], since = kind === "daily" ? startOfIstDay() : weekOpens();
  const [qs, answers] = await Promise.all([
    db.question.findMany({ where: { id: { in: ids } }, select: QUESTION_PUBLIC_SELECT }),
    db.attempt.findMany({ where: { userId, questionId: { in: ids }, context: "CHALLENGE", createdAt: { gte: since } }, orderBy: { createdAt: "asc" }, select: { questionId: true, isCorrect: true } }),
  ]);
  const first = new Map<string, boolean>();
  for (const a of answers) if (!first.has(a.questionId)) first.set(a.questionId, a.isCorrect);
  return ids.flatMap((id) => { const q = qs.find((x) => x.id === id); return q ? [{ question: q, answer: first.get(id) ?? null }] : []; });
}

/** Today's missions, counted from saved work. */
export async function missionsFor(userId: string) {
  const since = startOfIstDay();
  const [solved, cards, mistakes, daily] = await Promise.all([
    db.attempt.groupBy({ by: ["questionId"], where: { userId, isCorrect: true, createdAt: { gte: since } } }),
    db.reviewCard.count({ where: { userId, lastReviewedAt: { gte: since } } }),
    db.attempt.groupBy({ by: ["questionId"], where: { userId, isCorrect: true, context: "REVISION", createdAt: { gte: since } } }),
    challengeFor(userId, "daily"),
  ]);
  return [
    { key: "solve", title: "Solve 10 questions", value: solved.length, goal: 10, href: "/gym" },
    { key: "challenge", title: "Finish the daily challenge", value: daily.filter((d) => d.answer !== null).length, goal: daily.length || 5, href: "/challenges#daily" },
    { key: "cards", title: "Review 15 flashcards", value: cards, goal: 15, href: "/revision" },
    { key: "mistake", title: "Fix 2 old mistakes", value: mistakes.length, goal: 2, href: "/mistakes" },
  ].map((m) => ({ ...m, value: Math.min(m.goal, m.value), done: m.value >= m.goal }));
}

export type BoardRow = { userId: string; name: string; points: number; solved: number; rank: number };
/** This week's points: each question counts once, by its level. Time spent, page views and repeats count for nothing. */
export const weeklyBoard = (subject?: string) => pointsBoard(weekOpens(), new Date(weekOpens().getTime() + WEEK), subject);
/** The same points over the calendar month, in Indian time. */
export const monthlyBoard = (subject?: string) => pointsBoard(monthOpens(), new Date(Date.now() + 60_000), subject);
export const monthOpens = (day = istDay()) => new Date(`${day.slice(0, 7)}-01T00:00:00+05:30`);

async function pointsBoard(since: Date, until: Date, subject?: string): Promise<BoardRow[]> {
  const right = await db.attempt.findMany({ where: { isCorrect: true, createdAt: { gte: since, lt: until }, user: { role: "STUDENT" }, ...(subject ? { question: { subject: { slug: subject } } } : {}) }, distinct: ["userId", "questionId"], select: { userId: true, questionId: true, question: { select: { level: true } }, user: { select: { name: true, profile: { select: { onBoards: true } } } } } });
  const fresh = right.filter((r) => !isSample(r.userId));
  const users = [...new Set(fresh.map((r) => r.userId))];
  const before = new Set((await db.attempt.findMany({ where: { userId: { in: users }, questionId: { in: [...new Set(fresh.map((r) => r.questionId))] }, isCorrect: true, createdAt: { lt: since } }, distinct: ["userId", "questionId"], select: { userId: true, questionId: true } })).map((r) => `${r.userId}:${r.questionId}`));
  const by = new Map<string, { name: string; points: number; solved: number }>();
  for (const r of fresh) {
    if (before.has(`${r.userId}:${r.questionId}`)) continue;
    const u = by.get(r.userId) ?? { name: boardName(r.user), points: 0, solved: 0 };
    u.points += r.question.level ?? 4; u.solved++;
    by.set(r.userId, u);
  }
  const rows = [...by].map(([userId, u]) => ({ userId, ...u })).sort((a, b) => b.points - a.points);
  return rows.map((r) => ({ ...r, rank: 1 + rows.filter((x) => x.points > r.points).length }));
}

export const IMPROVE_MIN = 20;
export type ImproveRow = { userId: string; name: string; before: number; now: number; gain: number; rank: number };
/** Who raised their accuracy most: the last 14 days against the 14 before, with enough different questions in both. */
export async function improvementBoard(): Promise<ImproveRow[]> {
  const cut = new Date(startOfIstDay().getTime() - 13 * 86400_000), from = new Date(cut.getTime() - 14 * 86400_000);
  const rows = await db.$queryRaw<{ userId: string; late: boolean; n: number; ok: number }[]>`
    SELECT f."userId", f."createdAt" >= ${cut} AS late, COUNT(*)::int AS n, (COUNT(*) FILTER (WHERE f."isCorrect"))::int AS ok
    FROM (SELECT DISTINCT ON (a."userId", a."questionId") a."userId", a."isCorrect", a."createdAt" FROM "Attempt" a JOIN "User" u ON u.id = a."userId" AND u.role = 'STUDENT' ORDER BY a."userId", a."questionId", a."createdAt") f
    WHERE f."createdAt" >= ${from} GROUP BY 1, 2 HAVING COUNT(*) >= ${IMPROVE_MIN}`;
  const ids = [...new Set(rows.map((r) => r.userId))].filter((id) => !isSample(id) && rows.filter((r) => r.userId === id).length === 2);
  const users = new Map((await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, profile: { select: { onBoards: true } } } })).map((u) => [u.id, u]));
  const pct = (id: string, late: boolean) => { const r = rows.find((x) => x.userId === id && x.late === late)!; return Math.round((r.ok / r.n) * 100); };
  const list = ids.map((id) => { const before = pct(id, false), now = pct(id, true); return { userId: id, name: boardName(users.get(id)!), before, now, gain: now - before }; }).filter((r) => r.gain > 0).sort((a, b) => b.gain - a.gain);
  return list.map((r) => ({ ...r, rank: 1 + list.filter((x) => x.gain > r.gain).length }));
}

/** Best finished Formula Arena run of each student this week. */
export async function arenaBoard() {
  const runs = await db.arenaRun.findMany({ where: { endedAt: { gte: weekOpens() }, score: { not: null }, user: { role: "STUDENT" } }, orderBy: { score: "desc" }, distinct: ["userId"], select: { userId: true, score: true, correct: true, total: true, user: { select: { name: true, profile: { select: { onBoards: true } } } } } });
  const rows = runs.filter((r) => !isSample(r.userId)).map((r) => ({ userId: r.userId, name: boardName(r.user), score: r.score!, correct: r.correct!, total: r.total })).sort((a, b) => b.score - a.score);
  return rows.map((r) => ({ ...r, rank: 1 + rows.filter((x) => x.score > r.score).length }));
}

export async function personalBests(userId: string) {
  const [profile, arena, mocks, days] = await Promise.all([
    db.studentProfile.findUnique({ where: { userId }, select: { longestStreak: true } }),
    db.arenaRun.aggregate({ where: { userId, endedAt: { not: null } }, _max: { score: true } }),
    db.mockAttempt.findMany({ where: { userId, status: "SUBMITTED", score: { not: null } }, select: { score: true, summary: true } }),
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(DISTINCT "questionId") AS n FROM "Attempt" WHERE "userId" = ${userId} AND "isCorrect" GROUP BY ("createdAt" + interval '330 minutes')::date ORDER BY n DESC LIMIT 1`,
  ]);
  const pct = mocks.flatMap((m) => { const max = (m.summary as { max?: number } | null)?.max; return max ? [Math.round((m.score! / max) * 100)] : []; });
  return { streak: profile?.longestStreak ?? 0, arena: arena._max.score ?? null, mock: pct.length ? Math.max(...pct) : null, day: Number(days[0]?.n ?? 0) };
}
