import "server-only";
import type { Prisma } from "@prisma/client";
import { HttpError } from "./auth";
import { db } from "./db";

/** Solutions and hints stay closed while the same question sits in the student's live mock. */
export async function blockDuringMock(userId: string, questionId: string) {
  const live = await db.mockAttempt.findFirst({
    where: { userId, status: "IN_PROGRESS", endsAt: { gt: new Date() }, mockExam: { items: { some: { questionId } } } },
    select: { id: true },
  });
  if (live) throw new HttpError(409, "This question is in the mock test you are taking. Finish or submit the mock first.");
  if (!(await mayOpen(userId, questionId))) throw new HttpError(403, "This question belongs to a full practice paper. It opens after you take that paper.");
}

/** Questions kept for a full paper stay closed until the student has finished a test that holds them. */
export async function mayOpen(userId: string, questionId: string) {
  const q = await db.question.findUnique({ where: { id: questionId }, select: { reserved: true } });
  if (!q?.reserved) return true;
  return !!(await db.mockAttempt.findFirst({ where: { userId, status: "SUBMITTED", responses: { some: { questionId } } }, select: { id: true } }));
}

/** Fields safe to send before the student answers: no correctness flags, explanations or solutions. */
export const QUESTION_PUBLIC_SELECT = {
  id: true, type: true, statement: true, level: true, difficulty: true, approxTimeSec: true, source: true,
  pyqYear: true, pyqSession: true, pyqShift: true, sourceAttribution: true, matchLists: true, exam: true,
  passage: { select: { title: true, body: true } },
  chapter: { select: { name: true, slug: true } },
  topic: { select: { name: true, slug: true } },
  subject: { select: { slug: true } },
  options: { select: { id: true, label: true, text: true }, orderBy: { order: "asc" } },
} satisfies Prisma.QuestionSelect;

export type PublicQuestion = Prisma.QuestionGetPayload<{ select: typeof QUESTION_PUBLIC_SELECT }>;

export type Reveal = {
  isCorrect: boolean;
  /** JEE Advanced marks for MULTIPLE/MATCH questions (null otherwise) */
  marks: number | null;
  markScheme: string | null;
  correctOptionId: string | null;
  correctAnswerText: string;
  numericalAnswer: number | null;
  solution: string;
  conceptTested: string;
  formulaUsed: string;
  whyFormula: string;
  altMethod: string | null;
  commonMistakes: string;
  /** chapters this one builds on */
  prerequisites: { slug: string; name: string }[];
  approxTimeSec: number;
  options: { id: string; label: string; isCorrect: boolean; explanation: string }[];
  related: { id: string; statement: string; topicSlug: string | null }[];
};
