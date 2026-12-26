import { z } from "zod";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { clientIp, hit } from "@/lib/rate-limit";
import { sampleTest } from "@/lib/sample-test";

/** Marks one answer of the home page's sample test. Nothing is saved. */
export const POST = handler(async (req) => {
  if (!hit(`sample:${clientIp(req)}`, 40, 600_000).allowed) throw new HttpError(429, "Too many answers in a short time. Try again in a few minutes.");
  const input = await body(req, z.object({ questionId: z.string().max(80), optionId: z.string().max(80) }));
  if (!(await sampleTest()).some((q) => q.id === input.questionId)) throw new HttpError(404, "This question is not in the sample test.");
  const q = await db.question.findUniqueOrThrow({ where: { id: input.questionId }, select: { solution: true, options: { select: { id: true, isCorrect: true } } } });
  const right = q.options.find((o) => o.isCorrect);
  return { right: right?.id === input.optionId, correctOptionId: right?.id, solution: q.solution };
});
