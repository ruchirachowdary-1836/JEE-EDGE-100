import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { getSettings } from "./config";
import { istDay } from "./utils";
import { isSample } from "./sample";
import { rankList } from "./scoring";
import { pickSeeded } from "./pick";
import { settleIfExpired, type ExamSummary } from "./exam";
import { LAST_DAY } from "./timetable-plan";

const SUBJECTS = ["physics", "chemistry", "mathematics"] as const;
const DAY = 86400_000;

/** Monday of the IST week that holds this day, as YYYY-MM-DD. */
export function weekStart(day = istDay()) {
  const d = new Date(`${day}T00:00:00Z`);
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
}
const at = (day: string) => new Date(`${day}T00:00:00+05:30`);
const shortDay = (day: string) => at(day).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

type Plan = { id: string; title: string; series: string; about: string; minutes: number; opens: Date; closes: Date; sections: { subject: string; mcq: number; numerical: number }[] };
function plans(): Plan[] {
  const day = istDay(), week = weekStart(day), dayEnd = new Date(at(day).getTime() + DAY), weekEnd = new Date(at(week).getTime() + 7 * DAY);
  const subject = SUBJECTS[(Math.round(at(day).getTime() / DAY)) % 3];
  const name = subject[0].toUpperCase() + subject.slice(1);
  return [
    { id: `daily-${day}`, title: `Daily test, ${shortDay(day)}`, series: "DAILY", about: "Twelve questions, four from each subject. Open until midnight.", minutes: 28, opens: at(day), closes: dayEnd, sections: SUBJECTS.map((s) => ({ subject: s, mcq: 3, numerical: 1 })) },
    { id: `subject-${day}`, title: `${name} test, ${shortDay(day)}`, series: "SUBJECT", about: `Fifteen ${name} questions. The subject changes every day.`, minutes: 36, opens: at(day), closes: dayEnd, sections: [{ subject, mcq: 12, numerical: 3 }] },
    // the timetable has its own weekly test every Sunday until it ends
    ...(week <= LAST_DAY ? [] : [{ id: `weekly-${week}`, title: `Weekly test, week of ${shortDay(week)}`, series: "WEEKLY", about: "Thirty questions in JEE Main style. Open until Sunday night.", minutes: 72, opens: at(week), closes: weekEnd, sections: SUBJECTS.map((s) => ({ subject: s, mcq: 8, numerical: 2 })) }]),
  ];
}

/** Makes today's and this week's open tests the first time anyone looks for them. */
export async function ensureSeries() {
  const want = plans();
  const have = new Set((await db.mockExam.findMany({ where: { id: { in: want.map((p) => p.id) } }, select: { id: true } })).map((m) => m.id));
  const missing = want.filter((p) => !have.has(p.id));
  if (!missing.length) return;
  const { examPattern } = await getSettings();
  const pool = await db.question.findMany({ where: { publishStatus: "PUBLISHED", reserved: false, type: { in: ["MCQ", "NUMERICAL"] }, level: { gte: 2 } }, select: { id: true, type: true, numericalAnswer: true, subject: { select: { slug: true } } }, orderBy: { id: "asc" } });
  for (const p of missing) {
    const items = p.sections.flatMap((s) => (["MCQ", "NUMERICAL"] as const).flatMap((t) => {
      const n = t === "MCQ" ? s.mcq : s.numerical;
      const list = pool.filter((q) => q.subject.slug === s.subject && q.type === t && (t === "MCQ" || Number.isInteger(q.numericalAnswer)));
      return list.length < n ? [null] : pickSeeded(list, n, `${p.id}:${s.subject}:${t}`).map((q) => ({ questionId: q.id, section: s.subject }));
    }));
    if (items.some((i) => !i)) continue; // the bank is too small for this one
    try {
      await db.mockExam.create({ data: { id: p.id, title: p.title, description: p.about, kind: "CUSTOM", series: p.series, durationMin: p.minutes, opensAt: p.opens, closesAt: p.closes, ranked: true, proctoring: "OPTIONAL", publishStatus: "PUBLISHED", reviewStatus: "VERIFIED", pattern: { sections: p.sections, marks: examPattern.marks }, items: { create: items.map((i, order) => ({ ...i!, order })) } } });
    } catch (e) { if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e; } // another visitor made it first
  }
}

export type Ranked = { attemptId: string; userId: string; name: string; score: number; accuracy: number; attempted: number; usedSec: number; rank: number; percentile: number; perSubject: ExamSummary["perSubject"]; mode: string };

/** The name other students see. */
export const boardName = (u: { name: string; profile: { onBoards: boolean } | null }) => (u.profile?.onBoards === false ? "A student" : shortName(u.name));

/** First name and initial: enough for friends to recognise, without publishing full names. */
export const shortName = (n: string) => { const [a, ...rest] = n.trim().split(/\s+/); return rest.length ? `${a} ${rest[rest.length - 1][0].toUpperCase()}.` : a; };

/**
 * Who counts: each student's first attempt, started while the test was open, that finished. Administrators, sample
 * students and attempts an administrator removed after review are left out.
 */
export async function rankingFor(mockExamId: string): Promise<Ranked[]> {
  const late = await db.mockAttempt.findMany({ where: { mockExamId, status: "IN_PROGRESS", endsAt: { lt: new Date() } }, select: { id: true }, take: 200 });
  for (const a of late) await settleIfExpired(a.id);
  const rows = await db.mockAttempt.findMany({ where: { mockExamId, status: "SUBMITTED", rankEligible: true, score: { not: null }, user: { role: "STUDENT" }, OR: [{ reviewResult: null }, { reviewResult: { not: "UPHELD" } }] }, include: { user: { select: { name: true, profile: { select: { onBoards: true } } } } } });
  return rankList(rows.filter((a) => a.summary && !isSample(a.userId)).map((a) => {
    const s = a.summary as unknown as ExamSummary;
    return { attemptId: a.id, userId: a.userId, name: boardName(a.user), score: s.score, accuracy: s.accuracy, attempted: s.correct + s.incorrect, usedSec: Math.max(0, Math.round(((a.submittedAt ?? a.endsAt).getTime() - a.startedAt.getTime()) / 1000)), perSubject: s.perSubject, mode: a.mode };
  }));
}

export function subjectRank(rows: Ranked[], subject: string, userId: string) {
  const mine = rows.find((r) => r.userId === userId)?.perSubject[subject];
  return mine ? 1 + rows.filter((r) => (r.perSubject[subject]?.score ?? -999) > mine.score).length : null;
}

/** How many students scored in each tenth of the total marks. Below zero counts in the first group. */
export function distribution(scores: number[], max: number) {
  return Array.from({ length: 10 }, (_, i) => ({ range: `${i * 10}–${i * 10 + 10}%`, students: scores.filter((s) => Math.min(9, Math.max(0, Math.floor((s / Math.max(1, max)) * 10))) === i).length }));
}
