import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { reviewDaysFor } from "@/lib/review-days";
import { blockDuringMock } from "@/lib/questions";
import { nextMistakeReview } from "@/lib/srs";
import { answerText } from "@/lib/exam";

const CATEGORIES = ["CONCEPTUAL", "FORMULA_SELECTION", "CALCULATION", "INTERPRETATION", "TIME_MANAGEMENT", "GUESSING", "SILLY"] as const;

const schema = z.object({
  questionId: z.string().min(1),
  category: z.enum(CATEGORIES).nullable().optional(),
  observation: z.string().max(4000).optional(),
  resolved: z.boolean().optional(),
  /** outcome of a scheduled re-attempt */
  review: z.enum(["correct", "wrong"]).optional(),
  /** manually add a question (e.g. a lucky guess that was correct) */
  add: z.boolean().optional(),
});

export const PATCH = handler(async (req) => {
  const user = await apiUser();
  const input = await body(req, schema);
  const where = { userId_questionId: { userId: user.id, questionId: input.questionId } };
  let entry = await db.mistakeEntry.findUnique({ where });
  const days = await reviewDaysFor(user.id);

  if (!entry) {
    await blockDuringMock(user.id, input.questionId);
    if (!input.add) throw new HttpError(404, "This question is not in your mistake notebook.");
    const q = await db.question.findUnique({ where: { id: input.questionId }, include: { options: true } });
    if (!q) throw new HttpError(404, "Question not found.");
    entry = await db.mistakeEntry.create({
      data: {
        userId: user.id, questionId: q.id, selectedAnswer: "(added manually)",
        correctAnswer: answerText(q).right,
        nextReviewAt: new Date(Date.now() + (days[0] ?? 1) * 86400_000),
      },
    });
  }

  const data: Record<string, unknown> = {};
  if (input.category !== undefined) { data.category = input.category; data.categoryBy = input.category ? "STUDENT" : ""; }
  if (input.observation !== undefined) data.observation = input.observation;
  if (input.resolved !== undefined) data.resolved = input.resolved;
  if (input.review) {
    const n = nextMistakeReview(entry.reviewCount, input.review, days);
    data.reviewCount = n.reviewCount;
    if (n.resolved) data.resolved = true;
    if (n.nextReviewAt) data.nextReviewAt = n.nextReviewAt;
    if (input.review === "wrong") {
      data.occurrences = entry.occurrences + 1;
      data.resolved = false;
    }
  }
  const updated = await db.mistakeEntry.update({ where, data });
  return { ok: true, resolved: updated.resolved, nextReviewAt: updated.nextReviewAt, category: updated.category };
});
