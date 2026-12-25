import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { ARENA, makeDeck } from "@/lib/arena";
import { hit } from "@/lib/rate-limit";

export const POST = handler(async (req) => {
  const user = await apiUser();
  if (!hit(`arena:${user.id}`, 6, 60_000).allowed) throw new HttpError(429, "Take a short break before the next round.");
  const { subject } = await body(req, z.object({ subject: z.enum(["physics", "chemistry", "mathematics"]).optional() }));
  const deck = await makeDeck(user.id, subject);
  if (deck.length < ARENA.questions) throw new HttpError(400, "There are not enough formulas for a round yet.");
  const run = await db.arenaRun.create({ data: { userId: user.id, deck, total: deck.length } });
  return { id: run.id, seconds: ARENA.seconds, questions: deck.map(({ prompt, tex, options }) => ({ prompt, tex, options })) };
});
