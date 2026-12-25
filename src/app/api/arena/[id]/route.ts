import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { ARENA, arenaScore, type ArenaQ } from "@/lib/arena";

/** Marks a round. The answers and the clock are both the server's own. */
export const POST = handler<{ params: { id: string } }>(async (req, { params }) => {
  const user = await apiUser();
  const { answers } = await body(req, z.object({ answers: z.array(z.number().int().min(0).max(3).nullable()).max(20) }));
  const run = await db.arenaRun.findFirst({ where: { id: params.id, userId: user.id } });
  if (!run) throw new HttpError(404, "Round not found.");
  const deck = run.deck as unknown as ArenaQ[], now = new Date(), used = (now.getTime() - run.startedAt.getTime()) / 1000;
  const late = used > ARENA.seconds + 15;
  const r = arenaScore(deck, late ? [] : answers, used);
  if (!(await db.arenaRun.updateMany({ where: { id: run.id, endedAt: null }, data: { endedAt: now, correct: r.correct, score: r.score } })).count) throw new HttpError(409, "This round is already finished.");
  // missed formulas go back to the front of the flashcard queue
  const missed = late ? [] : deck.filter((q, i) => answers[i] !== q.answer).map((q) => q.slug);
  for (const itemId of missed) await db.reviewCard.upsert({ where: { userId_cardType_itemId: { userId: user.id, cardType: "FORMULA", itemId } }, create: { userId: user.id, cardType: "FORMULA", itemId, mark: "REVISION", dueAt: now }, update: { mark: "REVISION", dueAt: now } });
  const best = (await db.arenaRun.aggregate({ where: { userId: user.id, endedAt: { not: null } }, _max: { score: true } }))._max.score ?? 0;
  return { ...r, late, best, answers: deck.map((q) => ({ slug: q.slug, answer: q.answer })) };
});
