import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { masteryFor } from "@/lib/learn";
import { fitsTypes, pickSet, setSchema, setWhere, struggling } from "@/lib/practice";
import { hit } from "@/lib/rate-limit";
import { SUBJECT_META } from "@/lib/utils";

/** Builds a practice set, timed or untimed, and saves it so it can be continued later. */
export const POST = handler(async (req) => {
  const user = await apiUser();
  const f = await body(req, setSchema);
  if (!hit(`set:${user.id}`, 60, 3600_000).allowed) throw new HttpError(429, "You have built a lot of sets in the last hour. Finish one first.");
  const [rows, mastery, live, marks] = await Promise.all([
    db.question.findMany({ where: setWhere(f), select: { id: true, type: true, numericalAnswer: true, topicId: true, level: true, passageId: true, attempts: { where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 1, select: { isCorrect: true } } } }),
    masteryFor(user.id),
    db.mockAttempt.findMany({ where: { userId: user.id, status: "IN_PROGRESS", endsAt: { gt: new Date() } }, select: { mockExam: { select: { items: { select: { questionId: true } } } } } }),
    f.only === "BOOKMARKED" ? db.bookmark.findMany({ where: { userId: user.id, itemType: "QUESTION" }, select: { itemId: true } }) : [],
  ]);
  const locked = new Set(live.flatMap((a) => a.mockExam.items.map((i) => i.questionId))), saved = new Set(marks.map((m) => m.itemId));
  const pool = rows.filter((q) => fitsTypes(f.types, q) && !locked.has(q.id)).map((q) => ({ id: q.id, topicId: q.topicId, level: q.level, passageId: q.passageId, last: q.attempts[0]?.isCorrect ?? null }))
    .filter((q) => (f.only === "NEW" ? q.last === null : f.only === "WRONG" ? q.last === false : f.only === "BOOKMARKED" ? saved.has(q.id) : true));
  if (!pool.length) throw new HttpError(404, "No question matches all of these choices. Remove one and try again.");
  const standing = new Map(mastery.map((t) => [t.id, { score: t.mastery.score, tries: t.mastery.tries }]));
  const questionIds = pickSet(pool, standing, f.count, f.order === "ADAPTIVE");
  const topics = new Set(pool.filter((q) => questionIds.includes(q.id)).map((q) => q.topicId));
  const read = mastery.filter((t) => topics.has(t.id) && struggling(standing.get(t.id))).slice(0, 3).map((t) => ({ slug: t.slug, name: t.name, score: t.mastery.score }));
  const names = f.topics.length === 1 ? mastery.find((t) => t.slug === f.topics[0])?.name : f.chapters.length === 1 ? mastery.find((t) => t.chapter === f.chapters[0])?.chapterName : f.subject ? SUBJECT_META[f.subject].name : null;
  const title = `${names ?? "Mixed practice"}${f.exam === "MAIN" ? ", JEE Main" : f.exam === "ADVANCED" ? ", JEE Advanced" : ""}${f.source === "PYQ" ? ", past questions" : ""}`;
  const set = await db.practiceSet.create({ data: { userId: user.id, title, filters: { ...f, read }, questionIds, durationMin: f.durationMin } });
  return { id: set.id, count: questionIds.length, available: pool.length, read };
});

export const PATCH = handler(async (req) => {
  const user = await apiUser(), { id } = await body(req, z.object({ id: z.string().min(1) }));
  const { count } = await db.practiceSet.updateMany({ where: { id, userId: user.id, finishedAt: null }, data: { finishedAt: new Date() } });
  if (!count && !(await db.practiceSet.findFirst({ where: { id, userId: user.id } }))) throw new HttpError(404, "Practice set not found.");
  return { ok: true };
});
