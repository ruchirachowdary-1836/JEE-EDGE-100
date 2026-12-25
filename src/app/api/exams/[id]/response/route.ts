import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";

const schema = z.object({
  questionId: z.string().min(1),
  selectedOptionId: z.string().nullable(),
  /** multiple-correct questions: every option ticked */
  selectedOptionIds: z.array(z.string()).max(10).default([]),
  numericalResponse: z.number().finite().nullable(),
  /** rises with every save, so an old save that arrives late is ignored */
  seq: z.number().int().min(1).max(2_000_000_000).optional(),
  state: z.enum(["NOT_VISITED", "NOT_ANSWERED", "ANSWERED", "MARKED", "ANSWERED_MARKED"]),
  timeDeltaSec: z.number().int().min(0).max(4 * 3600),
});

export const PUT = handler<{ params: { id: string } }>(async (req, { params }) => {
  const user = await apiUser();
  const input = await body(req, schema);
  const attempt = await db.mockAttempt.findUnique({ where: { id: params.id } });
  if (!attempt || attempt.userId !== user.id) throw new HttpError(404, "Attempt not found.");
  if (attempt.status !== "IN_PROGRESS") throw new HttpError(409, "This test has already been submitted.");
  if (attempt.endsAt.getTime() + 15_000 < Date.now()) throw new HttpError(409, "Time is up — the test is being submitted.");
  const answered = input.state === "ANSWERED" || input.state === "ANSWERED_MARKED";
  const ids = [...new Set([...(input.selectedOptionId ? [input.selectedOptionId] : []), ...input.selectedOptionIds])];
  if (ids.length) {
    const ok = await db.questionOption.count({ where: { id: { in: ids }, questionId: input.questionId } });
    if (ok !== ids.length) throw new HttpError(400, "Invalid option.");
  }
  await db.mockResponse.updateMany({
    where: { mockAttemptId: attempt.id, questionId: input.questionId, ...(input.seq ? { seq: { lt: input.seq } } : {}) },
    data: {
      selectedOptionId: answered ? input.selectedOptionId : null,
      selectedOptionIds: answered ? input.selectedOptionIds : [],
      ...(input.seq ? { seq: input.seq } : {}),
      numericalResponse: answered ? input.numericalResponse : null,
      state: input.state,
      timeSpentSec: { increment: input.timeDeltaSec },
    },
  });
  return { ok: true };
});
