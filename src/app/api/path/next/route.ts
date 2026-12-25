import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { handler } from "@/lib/api";
import { masteryFor } from "@/lib/learn";
import { nextLevel } from "@/lib/mastery";
import { QUESTION_PUBLIC_SELECT } from "@/lib/questions";

/** Picks the next question for a topic: the level follows the last answers, new questions come first. */
export const GET = handler(async (req) => {
  const user = await apiUser();
  const url = new URL(req.url), slug = url.searchParams.get("topic") ?? "", skip = (url.searchParams.get("skip") ?? "").split(",").filter(Boolean).slice(0, 30);
  const topic = await db.topic.findUnique({ where: { slug }, select: { id: true, slug: true } });
  if (!topic) throw new HttpError(404, "Topic not found.");
  const [m, recent, pool, live] = await Promise.all([
    masteryFor(user.id).then((l) => l.find((t) => t.id === topic.id)),
    db.attempt.findMany({ where: { userId: user.id, question: { topicId: topic.id, level: { not: null } }, createdAt: { gte: new Date(Date.now() - 3 * 3600_000) } }, orderBy: { createdAt: "desc" }, take: 2, select: { isCorrect: true, question: { select: { level: true } } } }),
    db.question.findMany({ where: { topicId: topic.id, publishStatus: "PUBLISHED", reserved: false, level: { not: null }, id: { notIn: skip } }, select: { ...QUESTION_PUBLIC_SELECT, attempts: { where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 1, select: { isCorrect: true } } } }),
    db.mockAttempt.findMany({ where: { userId: user.id, status: "IN_PROGRESS", endsAt: { gt: new Date() } }, select: { mockExam: { select: { items: { select: { questionId: true } } } } } }),
  ]);
  const locked = new Set(live.flatMap((a) => a.mockExam.items.map((i) => i.questionId)));
  const open = pool.filter((q) => !locked.has(q.id));
  if (!open.length) return { question: null, level: null };
  const want = nextLevel(recent.map((r) => ({ ok: r.isCorrect, level: r.question.level ?? 1 })), m?.mastery.score ?? 0);
  // new first, then ones last answered wrong, then the rest; within each group the closest level
  const rank = (q: (typeof open)[number]) => (q.attempts.length === 0 ? 0 : q.attempts[0].isCorrect ? 20 : 8) + Math.abs((q.level ?? 1) - want) * 3;
  const { attempts, ...question } = [...open].sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id))[0];
  return { question, level: want, seen: attempts.length > 0 };
});
