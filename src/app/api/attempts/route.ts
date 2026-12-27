import { z } from "zod";
import type { MistakeCategory } from "@prisma/client";
import { autoCategory } from "@/lib/mistake-category";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { reviewDaysFor } from "@/lib/review-days";
import { isNumericalCorrect } from "@/lib/scoring";
import { logEvent, syncMastery, topicStats } from "@/lib/progress";
import { blockDuringMock, type Reveal } from "@/lib/questions";
import { XP } from "@/lib/xp";
import { inChallenge } from "@/lib/challenges";
import { PREREQUISITES } from "@content/prerequisites";
import { ADVANCED_SCHEME, matchMarks, multipleMarks } from "@/lib/advanced";

const schema = z.object({
  questionId: z.string().min(1),
  context: z.enum(["GYM", "PYQ", "REVISION", "CHALLENGE"]),
  /** a learning-path question: it has no level lock, and a wrong answer still goes to the notebook */
  path: z.boolean().optional(),
  /** the practice set this question was opened from */
  setId: z.string().max(60).optional(),
  selectedOptionId: z.string().nullable().optional(),
  /** MULTIPLE questions: every option ticked */
  selectedOptionIds: z.array(z.string()).max(10).optional(),
  numericalResponse: z.number().finite().nullable().optional(),
  timeTakenSec: z.number().int().min(0).max(36000),
  /** answers given offline: whose they are, a one-time id, and when they were given */
  offline: z.object({ owner: z.string(), id: z.string().uuid(), at: z.number().int().positive() }).optional(),
});

export const POST = handler(async (req) => {
  const user = await apiUser();
  const input = await body(req, schema);
  if (input.offline) {
    if (input.offline.owner !== user.id) throw new HttpError(409, "These answers belong to another account.");
    if (await db.attempt.findUnique({ where: { userId_clientId: { userId: user.id, clientId: input.offline.id } }, select: { id: true } })) return { already: true };
  }
  const q = await db.question.findUnique({
    where: { id: input.questionId },
    include: { options: { orderBy: { order: "asc" } }, topic: { select: { id: true, slug: true, name: true } }, chapter: { select: { slug: true } } },
  });
  if (!q || q.publishStatus !== "PUBLISHED") throw new HttpError(404, "Question not found.");

  // Practising a question here reveals its solution, so block it while the same question sits in a live mock.
  await blockDuringMock(user.id, q.id);
  if (input.context === "CHALLENGE" && !(await inChallenge(q.id))) throw new HttpError(400, "This question is not in the current challenge.");

  const set = input.setId ? await db.practiceSet.findUnique({ where: { id: input.setId } }) : null;
  if (input.setId) {
    if (!set || set.userId !== user.id || !set.questionIds.includes(q.id)) throw new HttpError(404, "This question is not in that practice set.");
    if (set.durationMin && Date.now() > set.startedAt.getTime() + set.durationMin * 60_000 + 15_000) throw new HttpError(409, "The time for this set is over.");
  }
  // Enforce Gym level locks on the server, not just in the UI. A set the student built has no locks.
  if (input.context === "GYM" && !set && q.topicId && q.level && q.level > 1) {
    const s = (await topicStats(user.id, [q.topicId])).get(q.topicId);
    if ((s?.levelUnlocked ?? 1) < q.level) throw new HttpError(403, `Level ${q.level} is locked. Clear level ${q.level - 1} first.`);
  }

  let isCorrect = false;
  let selectedText = "";
  let marks: number | null = null;
  if (q.type === "MULTIPLE") {
    const ids = [...new Set(input.selectedOptionIds ?? [])];
    if (!ids.length) throw new HttpError(400, "Tick at least one option before submitting.");
    const picked = ids.map((id) => q.options.find((o) => o.id === id));
    if (picked.some((o) => !o)) throw new HttpError(400, "That option does not belong to this question.");
    const r = multipleMarks(ids, q.options.filter((o) => o.isCorrect).map((o) => o.id));
    isCorrect = r.fullyCorrect;
    marks = r.marks;
    selectedText = picked.map((o) => `(${o!.label})`).join(", ");
  } else if (q.type === "MCQ" || q.type === "MATCH") {
    if (!input.selectedOptionId) throw new HttpError(400, "Choose an option before submitting.");
    const opt = q.options.find((o) => o.id === input.selectedOptionId);
    if (!opt) throw new HttpError(400, "That option does not belong to this question.");
    isCorrect = opt.isCorrect;
    selectedText = `(${opt.label}) ${opt.text}`;
    if (q.type === "MATCH") marks = matchMarks(opt.id, q.options.find((o) => o.isCorrect)!.id).marks;
  } else {
    if (input.numericalResponse === null || input.numericalResponse === undefined) throw new HttpError(400, "Enter a numerical answer before submitting.");
    const given = input.numericalResponse;
    isCorrect = [q.numericalAnswer, ...q.altAnswers].some((a) => a !== null && isNumericalCorrect(given, a, q.numericalTolerance));
    selectedText = String(input.numericalResponse);
  }

  const correct = q.options.find((o) => o.isCorrect);
  const correctAnswerText = q.type === "MULTIPLE"
    ? q.options.filter((o) => o.isCorrect).map((o) => `(${o.label})`).join(", ")
    : q.type === "NUMERICAL" ? [q.numericalAnswer, ...q.altAnswers].join(" or ") : q.options.filter((o) => o.isCorrect).map((o) => `(${o.label}) ${o.text}`.trim()).join(" or ");

  // XP comes from the first try and the first correct answer; see lib/xp.ts
  const before = await db.attempt.groupBy({ by: ["isCorrect"], where: { userId: user.id, questionId: q.id } });
  const solvedBefore = before.some((b) => b.isCorrect);
  const xpGained = solvedBefore ? 0 : isCorrect ? XP.question - (before.length ? XP.tried : 0) : before.length ? 0 : XP.tried;

  const stored = await db.attempt.createMany({
    skipDuplicates: true, // the same offline answer sent twice at once is stored once
    data: {
      userId: user.id, questionId: q.id, context: input.context, isCorrect, timeTakenSec: input.timeTakenSec,
      selectedOptionId: q.type === "MULTIPLE" ? null : input.selectedOptionId ?? null, selectedOptionIds: q.type === "MULTIPLE" ? input.selectedOptionIds ?? [] : [],
      numericalResponse: input.numericalResponse ?? null, marks, setId: set?.id ?? null,
      // a device clock can be wrong: accept times from the last 30 days, never the future
      ...(input.offline ? { clientId: input.offline.id, createdAt: new Date(Math.min(Date.now(), Math.max(Date.now() - 30 * 86400_000, input.offline.at))) } : {}),
    },
  });
  if (!stored.count) return { already: true };

  let category: MistakeCategory | null = null;
  // REVISION re-attempts are scheduled from the mistake notebook, which records their outcome itself.
  if (!isCorrect && (input.context !== "REVISION" || input.path)) {
    const next = new Date(Date.now() + ((await reviewDaysFor(user.id))[0] ?? 1) * 86400_000);
    const where = { userId_questionId: { userId: user.id, questionId: q.id } }, old = await db.mistakeEntry.findUnique({ where, select: { categoryBy: true, occurrences: true } });
    category = autoCategory({ type: q.type, answer: q.numericalAnswer, given: input.numericalResponse ?? null, optionNote: q.options.find((o) => o.id === input.selectedOptionId)?.explanation ?? "", sec: input.timeTakenSec, target: q.approxTimeSec, occurrences: (old?.occurrences ?? 0) + 1, solvedBefore });
    const guess = old?.categoryBy === "STUDENT" ? {} : { category, categoryBy: "AUTO" };
    await db.mistakeEntry.upsert({
      where,
      create: { userId: user.id, questionId: q.id, selectedAnswer: selectedText, correctAnswer: correctAnswerText, nextReviewAt: next, category, categoryBy: "AUTO" },
      update: { ...guess, selectedAnswer: selectedText, occurrences: { increment: 1 }, resolved: false, reviewCount: 0, nextReviewAt: next },
    });
  }

  if (q.topic) {
    await syncMastery(user.id, q.topic.id);
    await logEvent(user.id, input.context === "PYQ" ? "PYQ" : "GYM", q.topic.name, input.context === "PYQ" ? `/q/${q.id}` : input.context === "CHALLENGE" ? "/challenges" : `/gym/${q.topic.slug}`);
  }

  const pre = PREREQUISITES[q.chapter.slug] ?? [];
  const prerequisites = pre.length ? (await db.chapter.findMany({ where: { slug: { in: pre } }, select: { slug: true, name: true } })).sort((a, b) => pre.indexOf(a.slug) - pre.indexOf(b.slug)) : [];
  const related = q.relatedIds.length
    ? await db.question.findMany({ where: { id: { in: q.relatedIds }, publishStatus: "PUBLISHED", reserved: false }, select: { id: true, statement: true, topic: { select: { slug: true } } } })
    : [];

  const levelUnlocked = q.topicId ? (await topicStats(user.id, [q.topicId])).get(q.topicId)?.levelUnlocked ?? 1 : null;

  const reveal: Reveal & { levelUnlocked: number | null; xpGained: number; mistakeCategory: MistakeCategory | null } = {
    mistakeCategory: category,
    isCorrect, xpGained, marks, markScheme: q.type === "MULTIPLE" ? ADVANCED_SCHEME.multiple.note : q.type === "MATCH" ? ADVANCED_SCHEME.match.note : null, correctOptionId: correct?.id ?? null, correctAnswerText, numericalAnswer: q.numericalAnswer,
    solution: q.solution, conceptTested: q.conceptTested, formulaUsed: q.formulaUsed, whyFormula: q.whyFormula,
    altMethod: q.altMethod, commonMistakes: q.commonMistakes, prerequisites, approxTimeSec: q.approxTimeSec,
    options: q.options.map((o) => ({ id: o.id, label: o.label, isCorrect: o.isCorrect, explanation: o.explanation })),
    related: related.map((r) => ({ id: r.id, statement: r.statement, topicSlug: r.topic?.slug ?? null })),
    levelUnlocked,
  };
  return reveal;
});
