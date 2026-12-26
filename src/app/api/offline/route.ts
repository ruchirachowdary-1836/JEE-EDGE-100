import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { handler } from "@/lib/api";
import { allCards } from "@/lib/cards";
import { inTest } from "@/lib/community";
import { topicStats } from "@/lib/progress";
import { requireFeature } from "@/lib/entitlements";
import { fullStatement } from "@/lib/statement";
import { hit } from "@/lib/rate-limit";
import type { OfflinePack } from "@/lib/offline";

/** One chapter to keep on the device: notes, formulas, cards, and practice questions the student has already unlocked. */
export const GET = handler(async (req) => {
  const user = await apiUser();
  const slug = z.string().min(1).max(100).parse(new URL(req.url).searchParams.get("chapter"));
  if (await inTest(user.id)) throw new HttpError(409, "Finish your test before saving chapters.");
  if (!hit(`offline:${user.id}`, 80, 3600_000).allowed) throw new HttpError(429, "You have saved a lot in the last hour. Try again later.");
  await requireFeature(user, "OFFLINE");
  const c = await db.chapter.findFirst({ where: { slug, publishStatus: "PUBLISHED" }, include: { subject: { select: { slug: true } }, topics: { where: { publishStatus: "PUBLISHED" }, orderBy: { order: "asc" }, include: { note: true } }, formulas: { where: { publishStatus: "PUBLISHED" }, orderBy: { name: "asc" } } } });
  if (!c) throw new HttpError(404, "Chapter not found.");
  const [cards, stats, questions, tried, saved] = await Promise.all([
    allCards(user.id, slug),
    topicStats(user.id, c.topics.map((t) => t.id)),
    db.question.findMany({ where: { chapterId: c.id, publishStatus: "PUBLISHED", reserved: false, source: "PRACTICE", topicId: { not: null } }, include: { options: { orderBy: { order: "asc" } }, topic: { select: { name: true } }, passage: { select: { title: true, body: true } } }, orderBy: [{ level: "asc" }, { id: "asc" }] }),
    db.attempt.groupBy({ by: ["questionId"], where: { userId: user.id, question: { chapterId: c.id } } }),
    db.bookmark.findMany({ where: { userId: user.id, itemType: "QUESTION" }, select: { itemId: true } }),
  ]);
  // a picture is not saved with the pack, so a question that needs one is left out
  const open = questions.filter((q) => !fullStatement(q).includes("/api/media/") && (q.level ?? 1) <= (stats.get(q.topicId!)?.levelUnlocked ?? 1)), did = new Set(tried.map((t) => t.questionId)), marked = new Set(saved.map((s) => s.itemId));
  // saved ones first, then new ones, then ones already tried
  const pick = [...open].sort((a, b) => Number(marked.has(b.id)) - Number(marked.has(a.id)) || Number(did.has(a.id)) - Number(did.has(b.id))).slice(0, 40);
  const pack: OfflinePack = {
    owner: user.id, slug, name: c.name, subject: c.subject.slug, savedAt: Date.now(),
    notes: c.topics.flatMap((t) => (t.note?.publishStatus === "PUBLISHED" ? [{ topic: t.name, sections: (t.note.sections as { title: string; body: string }[]).map((s) => ({ title: s.title, body: s.body })) }] : [])),
    formulas: c.formulas.map((f) => ({ name: f.name, expression: f.expression, whenToUse: f.whenToUse, whenNotToUse: f.whenNotToUse })),
    cards: cards.map((x) => ({ type: x.type, id: x.id, front: x.front, sub: x.frontSub, back: x.back, mark: x.mark })),
    questions: pick.map((q) => ({ id: q.id, type: q.type, topic: q.topic!.name, level: q.level, statement: fullStatement(q), matchLists: q.matchLists, options: q.options.map((o) => ({ id: o.id, label: o.label, text: o.text, isCorrect: o.isCorrect })), numericalAnswer: q.numericalAnswer, tolerance: q.numericalTolerance, solution: q.solution, saved: marked.has(q.id) })),
  };
  return pack;
});
