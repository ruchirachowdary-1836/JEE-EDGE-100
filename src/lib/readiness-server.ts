import "server-only";
import { db } from "./db";
import { getSettings } from "./config";
import { chapterScores, masteryFor } from "./learn";
import { readiness, type Exam, type Readiness } from "./readiness";
import { istDay, startOfIstDay } from "./utils";

/** An answer that says something about JEE Advanced: a hard question, or one of its own formats. */
export const isAdvancedWork = (q: { level: number | null; type: string; exam: string | null }) => q.exam === "ADVANCED" || (q.level ?? 0) >= 4 || q.type === "MULTIPLE" || q.type === "MATCH";

/** Both readiness scores from saved work, and a record of today's values for the trend. */
export async function readinessFor(userId: string): Promise<Record<Exam, Readiness>> {
  const since = new Date(startOfIstDay().getTime() - 13 * 86400_000), now = new Date();
  const [settings, all, hard, examinable, answers, mocks, events, cards, fixed, dueCards, dueMistakes] = await Promise.all([
    getSettings(), masteryFor(userId), masteryFor(userId, isAdvancedWork),
    db.chapter.findMany({ where: { publishStatus: "PUBLISHED", syllabusStatus: "EXAMINABLE" }, select: { slug: true } }),
    db.attempt.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 600, select: { isCorrect: true, timeTakenSec: true, question: { select: { level: true, type: true, exam: true, approxTimeSec: true } } } }),
    db.mockAttempt.findMany({ where: { userId, status: "SUBMITTED", score: { not: null }, mockExam: { kind: "FULL" } }, orderBy: { submittedAt: "desc" }, take: 20, select: { score: true, summary: true, mockExam: { select: { paper: true } } } }),
    db.studyEvent.findMany({ where: { userId, createdAt: { gte: since } }, select: { createdAt: true } }),
    db.reviewCard.count({ where: { userId, lastReviewedAt: { gte: since } } }),
    db.attempt.groupBy({ by: ["questionId"], where: { userId, context: "REVISION", createdAt: { gte: since } } }),
    db.reviewCard.count({ where: { userId, dueAt: { lte: now }, OR: [{ mark: null }, { mark: "REVISION" }] } }),
    db.mistakeEntry.count({ where: { userId, resolved: false, nextReviewAt: { lte: now } } }),
  ]);
  const inSyllabus = new Set(examinable.map((c) => c.slug)), activeDays = new Set(events.map((e) => istDay(e.createdAt))).size;
  const pcts = (paper: string) => mocks.filter((m) => m.mockExam.paper === paper).flatMap((m) => { const max = (m.summary as { max?: number } | null)?.max; return max ? [(m.score! / max) * 100] : []; });
  const list = (keep: (q: (typeof answers)[number]["question"]) => boolean) => answers.filter((a) => keep(a.question)).map((a) => ({ ok: a.isCorrect, sec: a.timeTakenSec, target: a.question.approxTimeSec }));
  const chapters = (t: typeof all) => [...chapterScores(t).values()].filter((c) => inSyllabus.has(c.slug)).map((c) => ({ score: c.score, weight: c.planWeight }));
  const shared = { activeDays, revised: cards + fixed.length, overdue: dueCards + dueMistakes };
  const out = {
    MAIN: readiness("MAIN", { ...shared, chapters: chapters(all), papers: pcts("MAIN"), answers: list((q) => q.type === "MCQ" || q.type === "NUMERICAL") }, settings.readiness.main),
    ADVANCED: readiness("ADVANCED", { ...shared, chapters: chapters(hard), papers: pcts("ADVANCED"), answers: list(isAdvancedWork) }, settings.readiness.advanced),
  };
  const day = istDay();
  if (answers.length) await Promise.all((["MAIN", "ADVANCED"] as const).map((exam) => {
    const data = { score: out[exam].score, parts: Object.fromEntries(out[exam].parts.map((p) => [p.key, p.value])) };
    return db.readinessSnapshot.upsert({ where: { userId_exam_day: { userId, exam, day } }, create: { userId, exam, day, ...data }, update: data });
  }));
  return out;
}
