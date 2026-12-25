import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { mayPost, openThread } from "@/lib/community";

/** Adds a reply. */
export const POST = handler<{ params: { id: string } }>(async (req, { params }) => {
  const user = await apiUser();
  const d = await body(req, z.object({ body: z.string().trim().min(2, "Write a reply first.").max(5000) }));
  const t = await openThread(user, params.id);
  if (t.locked && user.role !== "ADMIN") throw new HttpError(403, "This discussion is closed to new replies.");
  await mayPost(user, d.body);
  const [r] = await db.$transaction([
    db.reply.create({ data: { threadId: t.id, userId: user.id, body: d.body } }),
    db.thread.update({ where: { id: t.id }, data: { activeAt: new Date() } }),
  ]);
  return { id: r.id };
});

/** Students can remove their own discussion only while nobody else has replied; after that others' work is in it. */
export const DELETE = handler<{ params: { id: string } }>(async (_req, { params }) => {
  const user = await apiUser();
  const t = await db.thread.findFirst({ where: { id: params.id, userId: user.id }, select: { id: true, _count: { select: { replies: { where: { userId: { not: user.id } } } } } } });
  if (!t) throw new HttpError(404, "Discussion not found.");
  if (t._count.replies) throw new HttpError(409, "Others have replied, so this cannot be deleted. Report it if something is wrong.");
  await db.thread.delete({ where: { id: t.id } });
  return { ok: true };
});
