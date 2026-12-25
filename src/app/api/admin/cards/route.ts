import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { audit } from "@/lib/audit";

const schema = z.object({
  id: z.string().optional(), chapterId: z.string().min(1, "Choose a chapter"), topicId: z.string().nullable().default(null),
  front: z.string().trim().min(3, "Write the question side").max(1000), back: z.string().trim().min(1, "Write the answer side").max(4000),
});

export const PUT = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const { id, ...data } = await body(req, schema);
  if (!(await db.chapter.count({ where: { id: data.chapterId } }))) throw new HttpError(400, "Unknown chapter.");
  if (data.topicId && !(await db.topic.count({ where: { id: data.topicId, chapterId: data.chapterId } }))) throw new HttpError(400, "That topic is not in this chapter.");
  if (!id) { const card = await db.conceptCard.create({ data: { ...data, publishStatus: "DRAFT" } }); await audit(admin, "content.create", `conceptCard:${card.id}`, data.front); return { id: card.id }; }
  // like other content, an edited card needs review again
  const { count } = await db.conceptCard.updateMany({ where: { id }, data: { ...data, reviewStatus: "PENDING" } });
  if (!count) throw new HttpError(404, "Card not found.");
  await audit(admin, "content.save", `conceptCard:${id}`, data.front);
  return { id };
});

export const DELETE = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const { count } = await db.conceptCard.deleteMany({ where: { id } });
  if (!count) throw new HttpError(404, "Card not found.");
  await db.reviewCard.deleteMany({ where: { cardType: "CONCEPT", itemId: id } });
  await audit(admin, "content.delete", `conceptCard:${id}`);
  return { ok: true };
});
