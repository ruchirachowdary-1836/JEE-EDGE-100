import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { getSettings } from "@/lib/config";
import { schedule, type Grade } from "@/lib/srs";
import { logEvent } from "@/lib/progress";
import { cardExists } from "@/lib/cards";

const schema = z.object({ cardType: z.enum(["FORMULA", "CONCEPT", "REACTION", "NOTE"]), itemId: z.string().min(1), grade: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]) });

export const POST = handler(async (req) => {
  const user = await apiUser();
  const input = await body(req, schema);
  if (!(await cardExists(input.cardType, input.itemId))) throw new HttpError(404, "Card not found.");
  const settings = await getSettings();
  const key = { userId_cardType_itemId: { userId: user.id, cardType: input.cardType, itemId: input.itemId } };
  const card = (await db.reviewCard.findUnique({ where: key })) ?? { ease: 2.5, intervalDays: 0, repetitions: 0, lapses: 0 };
  const next = schedule(card, input.grade as Grade, settings.srs);
  await db.reviewCard.upsert({
    where: key,
    create: { userId: user.id, cardType: input.cardType, itemId: input.itemId, ...next, lastReviewedAt: new Date() },
    // forgetting a mastered card takes the mark away
    update: { ...next, lastReviewedAt: new Date(), ...(input.grade === 0 ? { mark: "REVISION" as const } : {}) },
  });
  const reviewsToday = await db.reviewCard.count({ where: { userId: user.id, lastReviewedAt: { gte: new Date(Date.now() - 60_000) } } });
  if (reviewsToday <= 1) await logEvent(user.id, "REVISION", `${input.cardType.toLowerCase()} flashcards`, input.cardType === "NOTE" ? "/flashcards" : `/revision?deck=${input.cardType}`);
  return { ok: true, dueAt: next.dueAt, intervalDays: next.intervalDays };
});

const markSchema = z.object({ cardType: schema.shape.cardType, itemId: z.string().min(1), mark: z.enum(["MASTERED", "REVISION"]).nullable() });

/** The student's own verdict on a card. "For revision" makes it due now; "mastered" takes it out of the queue. */
export const PATCH = handler(async (req) => {
  const user = await apiUser();
  const { cardType, itemId, mark } = await body(req, markSchema);
  if (!(await cardExists(cardType, itemId))) throw new HttpError(404, "Card not found.");
  const due = mark === "REVISION" ? { dueAt: new Date() } : {};
  await db.reviewCard.upsert({
    where: { userId_cardType_itemId: { userId: user.id, cardType, itemId } },
    create: { userId: user.id, cardType, itemId, mark, ...due },
    update: { mark, ...due },
  });
  return { ok: true, mark };
});
