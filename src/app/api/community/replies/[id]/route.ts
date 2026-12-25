import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { openThread } from "@/lib/community";

/** Marks a reply as helpful, or takes the mark away. */
export const POST = handler<{ params: { id: string } }>(async (req, { params }) => {
  const user = await apiUser();
  const { on } = await body(req, z.object({ on: z.boolean() }));
  const r = await db.reply.findFirst({ where: { id: params.id, hidden: false }, select: { id: true, userId: true, threadId: true } });
  if (!r) throw new HttpError(404, "Reply not found.");
  await openThread(user, r.threadId);
  if (r.userId === user.id) throw new HttpError(400, "You cannot mark your own reply.");
  const key = { userId: user.id, replyId: r.id };
  if (on) await db.replyVote.upsert({ where: { userId_replyId: key }, create: key, update: {} });
  else await db.replyVote.deleteMany({ where: key });
  return { votes: await db.replyVote.count({ where: { replyId: r.id } }) };
});

export const DELETE = handler<{ params: { id: string } }>(async (_req, { params }) => {
  const user = await apiUser();
  const { count } = await db.reply.deleteMany({ where: { id: params.id, userId: user.id } });
  if (!count) throw new HttpError(404, "Reply not found.");
  return { ok: true };
});
