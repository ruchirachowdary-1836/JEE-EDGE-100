import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { reviewDaysFor } from "@/lib/review-days";
import { masteryFor } from "@/lib/learn";
import { LEVEL_LABEL } from "@/lib/mastery";
import { logEvent, syncMastery } from "@/lib/progress";

const schema = z.object({ topic: z.string().max(120), questionIds: z.array(z.string()).min(5, "Answer five questions first.").max(12) });

/** Closes a recovery round. The result comes from the saved answers, not from the browser. */
export const POST = handler(async (req) => {
  const user = await apiUser();
  const input = await body(req, schema);
  const topic = await db.topic.findUnique({ where: { slug: input.topic } });
  if (!topic) throw new HttpError(404, "Topic not found.");
  const ids = [...new Set(input.questionIds)];
  const answers = await db.attempt.findMany({ where: { userId: user.id, questionId: { in: ids }, question: { topicId: topic.id }, createdAt: { gte: new Date(Date.now() - 6 * 3600_000) } }, orderBy: { createdAt: "asc" }, select: { questionId: true, isCorrect: true } });
  const first = new Map<string, boolean>();
  for (const a of answers) if (!first.has(a.questionId)) first.set(a.questionId, a.isCorrect);
  if (first.size < 5) throw new HttpError(400, "Answer five questions first.");
  const right = [...first.values()].filter(Boolean).length, passed = right / first.size >= 0.8;
  const days = await reviewDaysFor(user.id), now = new Date();
  const key = { userId_topicId: { userId: user.id, topicId: topic.id } };
  const old = await db.topicProgress.findUnique({ where: key });
  const recent = old?.lastRevisedAt && now.getTime() - old.lastRevisedAt.getTime() < 12 * 3600_000;
  let next: Date;
  if (passed) {
    // one revision a day at most, so repeating a round cannot push the schedule forward
    const count = (old?.revisedCount ?? 0) + (recent ? 0 : 1);
    await db.topicProgress.upsert({ where: key, create: { userId: user.id, topicId: topic.id, revisedCount: 1, lastRevisedAt: now }, update: recent ? {} : { revisedCount: count, lastRevisedAt: now } });
    next = new Date(now.getTime() + [...days, 30][Math.min(count - 1, days.length)] * 86400_000);
  } else {
    next = new Date(now.getTime() + (days[0] ?? 1) * 86400_000);
    await db.mistakeEntry.updateMany({ where: { userId: user.id, resolved: false, question: { topicId: topic.id }, nextReviewAt: { gt: next } }, data: { nextReviewAt: next } });
  }
  await syncMastery(user.id, topic.id);
  await logEvent(user.id, "REVISION", topic.name, `/path/${topic.slug}`);
  const m = (await masteryFor(user.id)).find((t) => t.id === topic.id)!.mastery;
  return { right, of: first.size, passed, nextRevision: next, level: LEVEL_LABEL[m.level], score: m.score };
});
