import "server-only";
import { db } from "./db";
import { freeBlanks, marksFor, maxMarks, pastCap, type MarkScheme, type TypeMarks } from "./scoring";
import { reviewDaysFor } from "./review-days";
import { autoCategory } from "./mistake-category";

export type MockPattern = { sections: { subject: string; mcq: number; numerical: number }[]; marks: MarkScheme; types?: TypeMarks; numericalCap?: number };

export type SubjectSummary = { score: number; max: number; correct: number; incorrect: number; unattempted: number; timeSec: number };
export type ExamSummary = {
  score: number; max: number; correct: number; incorrect: number; unattempted: number; accuracy: number; timeSec: number;
  perSubject: Record<string, SubjectSummary>;
  perChapter: { chapter: string; slug: string; subject: string; correct: number; incorrect: number; unattempted: number; score: number }[];
};

/** Scores an attempt, writes per-question marks, practice attempts and mistake entries, and stores the summary. Idempotent. */
export async function submitAttempt(attemptId: string) {
  const attempt = await db.mockAttempt.findUnique({
    where: { id: attemptId },
    include: {
      mockExam: { include: { items: { orderBy: { order: "asc" }, include: { question: { include: { options: true, chapter: true, subject: true } } } } } },
      responses: true,
    },
  });
  if (!attempt) throw new Error("Attempt not found");
  if (attempt.status === "SUBMITTED") return attempt;
  // Claim the attempt atomically so a manual submit racing the auto-submit cannot score it twice.
  const claimed = await db.mockAttempt.updateMany({ where: { id: attempt.id, status: "IN_PROGRESS" }, data: { status: "SUBMITTED", submittedAt: new Date() } });
  if (claimed.count === 0) return db.mockAttempt.findUniqueOrThrow({ where: { id: attempt.id } });

  const pattern = attempt.mockExam.pattern as MockPattern;
  const scheme = pattern.marks;
  const resp = new Map(attempt.responses.map((r) => [r.questionId, r]));
  const summary: ExamSummary = { score: 0, max: 0, correct: 0, incorrect: 0, unattempted: 0, accuracy: 0, timeSec: 0, perSubject: {}, perChapter: [] };
  const chapters = new Map<string, ExamSummary["perChapter"][number]>();
  const slots = attempt.mockExam.items.map((i) => ({ id: i.questionId, section: i.section, numerical: i.question.type === "NUMERICAL" }));
  const past = pastCap(slots.map((s) => ({ ...s, answered: resp.get(s.id)?.numericalResponse != null })), pattern.numericalCap);
  const marked = new Map(attempt.mockExam.items.map(({ question: q }) => {
    const r = resp.get(q.id);
    return [q.id, marksFor(q, { selectedOptionId: r?.selectedOptionId ?? null, selectedOptionIds: r?.selectedOptionIds, numericalResponse: past.has(q.id) ? null : r?.numericalResponse ?? null }, scheme, pattern.types)] as const;
  }));
  const free = freeBlanks(slots.map((s) => ({ ...s, ok: marked.get(s.id)!.isCorrect })), pattern.numericalCap);
  for (const item of attempt.mockExam.items) {
    const q = item.question;
    const r = resp.get(q.id);
    const result = marked.get(q.id)!;
    const subj = (summary.perSubject[item.section] ??= { score: 0, max: 0, correct: 0, incorrect: 0, unattempted: 0, timeSec: 0 });
    const label = chapterLabel(q), key = `${item.section}|${label}`;
    const ch = chapters.get(key) ?? { chapter: label, slug: label === q.chapter.name ? q.chapter.slug : "", subject: q.subject.slug, correct: 0, incorrect: 0, unattempted: 0, score: 0 };
    const top = free.has(q.id) ? 0 : maxMarks(q.type, pattern);
    subj.max += top;
    summary.max += top;
    subj.timeSec += r?.timeSpentSec ?? 0;
    summary.timeSec += r?.timeSpentSec ?? 0;
    summary.score += result.marks;
    subj.score += result.marks;
    ch.score += result.marks;
    if (free.has(q.id)) { /* a blank the paper allows */ }
    else if (!result.attempted) { summary.unattempted++; subj.unattempted++; ch.unattempted++; }
    else if (result.isCorrect) { summary.correct++; subj.correct++; ch.correct++; }
    else { summary.incorrect++; subj.incorrect++; ch.incorrect++; }
    if (!free.has(q.id)) chapters.set(key, ch);

    await db.mockResponse.upsert({
      where: { mockAttemptId_questionId: { mockAttemptId: attempt.id, questionId: q.id } },
      create: { mockAttemptId: attempt.id, questionId: q.id, isCorrect: result.isCorrect, marks: result.marks },
      update: { isCorrect: result.isCorrect, marks: result.marks },
    });
  }
  const attempted = summary.correct + summary.incorrect;
  summary.accuracy = attempted ? Math.round((summary.correct / attempted) * 100) : 0;
  summary.perChapter = [...chapters.values()].sort((a, b) => a.score - b.score);

  const done = await db.mockAttempt.update({
    where: { id: attempt.id },
    data: { score: summary.score, summary },
  });
  if (answersOpen(attempt.mockExam)) await fileResults(attempt.id);
  return done;
}

/** Papers from past years also hold chapters that have left the syllabus. Those keep their own name in the analysis. */
export const chapterLabel = (q: { id: string; conceptTested: string; chapter: { name: string } }) => (q.id.startsWith("pyq-") && q.conceptTested ? q.conceptTested : q.chapter.name);

/** Answers to a ranked test stay closed until everyone's time to start it is over. */
export function answersOpen(m: { ranked: boolean; closesAt: Date | null }) {
  return !m.ranked || !m.closesAt || m.closesAt.getTime() <= Date.now();
}

type Opt = { id: string; label: string; text: string; isCorrect: boolean };
/** A student's answer and the right answer, in words, for any question type. */
export function answerText(q: { type: string; numericalAnswer: number | null; altAnswers?: number[]; bonus?: boolean; options: Opt[] }, r?: { selectedOptionId: string | null; selectedOptionIds: string[]; numericalResponse: number | null } | null) {
  const show = (list: Opt[]) => (list.length ? (q.type === "MULTIPLE" ? list.map((o) => `(${o.label})`).join(", ") : list.map((o) => `(${o.label}) ${o.text}`.trim()).join(" or ")) : null);
  const anyAnswer = "Full marks to all";
  if (q.type === "NUMERICAL") return { yours: r?.numericalResponse != null ? String(r.numericalResponse) : null, right: q.bonus ? anyAnswer : [q.numericalAnswer, ...(q.altAnswers ?? [])].join(" or ") };
  return { yours: show(q.options.filter((o) => (q.type === "MULTIPLE" ? r?.selectedOptionIds.includes(o.id) : o.id === r?.selectedOptionId))), right: q.bonus ? anyAnswer : show(q.options.filter((o) => o.isCorrect)) ?? "" };
}

/** Writes a submitted attempt into the practice history and the mistake notebook, once. */
export async function fileResults(attemptId: string) {
  const claimed = await db.mockAttempt.updateMany({ where: { id: attemptId, status: "SUBMITTED", filedAt: null }, data: { filedAt: new Date() } });
  if (!claimed.count) return;
  const a = await db.mockAttempt.findUniqueOrThrow({ where: { id: attemptId }, include: { responses: { where: { isCorrect: { not: null } } } } });
  const qs = new Map((await db.question.findMany({ where: { id: { in: a.responses.map((r) => r.questionId) } }, include: { options: { orderBy: { order: "asc" } } } })).filter((q) => !q.bonus && q.conceptTested !== "Aptitude").map((q) => [q.id, q])); // a free mark is not practice, and Aptitude is not a chapter here
  const next = new Date(Date.now() + ((await reviewDaysFor(a.userId))[0] ?? 1) * 86400_000);
  const ids = a.responses.map((r) => r.questionId);
  const [solved, known] = await Promise.all([
    db.attempt.findMany({ where: { userId: a.userId, isCorrect: true, questionId: { in: ids } }, distinct: ["questionId"], select: { questionId: true } }).then((l) => new Set(l.map((x) => x.questionId))),
    db.mistakeEntry.findMany({ where: { userId: a.userId, questionId: { in: ids } }, select: { questionId: true, categoryBy: true, occurrences: true } }).then((l) => new Map(l.map((x) => [x.questionId, x]))),
  ]);
  await db.attempt.createMany({
    data: a.responses.filter((r) => qs.has(r.questionId)).map((r) => ({ userId: a.userId, questionId: r.questionId, context: "MOCK" as const, isCorrect: !!r.isCorrect, timeTakenSec: r.timeSpentSec, selectedOptionId: r.selectedOptionId, selectedOptionIds: r.selectedOptionIds, numericalResponse: r.numericalResponse, marks: r.marks })),
  });
  for (const r of a.responses) {
    const q = qs.get(r.questionId);
    if (r.isCorrect || !q) continue;
    const t = answerText(q, r), old = known.get(q.id);
    // a type the student already chose, here or on the result page, is kept
    const own = r.mistakeCategory ?? null;
    const category = own ?? autoCategory({ type: q.type, answer: q.numericalAnswer, given: r.numericalResponse, optionNote: q.options.find((o) => o.id === r.selectedOptionId)?.explanation ?? "", sec: r.timeSpentSec, target: q.approxTimeSec, occurrences: (old?.occurrences ?? 0) + 1, solvedBefore: solved.has(q.id) });
    const categoryBy = own ? "STUDENT" : "AUTO";
    await db.mistakeEntry.upsert({
      where: { userId_questionId: { userId: a.userId, questionId: q.id } },
      create: { userId: a.userId, questionId: q.id, selectedAnswer: t.yours ?? "", correctAnswer: t.right, nextReviewAt: next, category, categoryBy },
      update: { ...(old?.categoryBy === "STUDENT" && !own ? {} : { category, categoryBy }), selectedAnswer: t.yours ?? "", occurrences: { increment: 1 }, resolved: false, reviewCount: 0, nextReviewAt: next },
    });
  }
}

/** Auto-submits an in-progress attempt whose time has run out (with a small grace period for network latency). */
export async function settleIfExpired(attemptId: string) {
  const a = await db.mockAttempt.findUnique({ where: { id: attemptId }, select: { status: true, endsAt: true } });
  if (a && a.status === "IN_PROGRESS" && a.endsAt.getTime() + 15_000 < Date.now()) await submitAttempt(attemptId);
}
