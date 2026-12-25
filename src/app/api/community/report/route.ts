import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { openThread } from "@/lib/community";
import { REPORTS_TO_HIDE } from "@/lib/community-rules";
import { hit } from "@/lib/rate-limit";

export const POST = handler(async (req) => {
  const user = await apiUser();
  const d = await body(req, z.object({ threadId: z.string().optional(), replyId: z.string().optional(), reason: z.string().trim().min(3, "Say what is wrong in a few words.").max(500) }).refine((x) => !!x.threadId !== !!x.replyId, "Report one post at a time."));
  if (!hit(`report:${user.id}`, 20, 86400_000).allowed) throw new HttpError(429, "You have sent many reports today. Please write to us through the contact form.");
  const reply = d.replyId ? await db.reply.findUnique({ where: { id: d.replyId }, select: { threadId: true } }) : null;
  if (d.replyId && !reply) throw new HttpError(404, "Reply not found.");
  await openThread(user, d.threadId ?? reply!.threadId);
  const on = d.threadId ? { threadId: d.threadId } : { replyId: d.replyId };
  if (await db.report.findFirst({ where: { userId: user.id, handledAt: null, ...on } })) return { ok: true, already: true };
  await db.report.create({ data: { userId: user.id, reason: d.reason, ...on } });
  // several different students agreeing hides a post until an administrator looks at it
  if ((await db.report.count({ where: { handledAt: null, ...on } })) >= REPORTS_TO_HIDE) {
    if (d.threadId) await db.thread.update({ where: { id: d.threadId }, data: { hidden: true } });
    else await db.reply.update({ where: { id: d.replyId }, data: { hidden: true } });
  }
  return { ok: true };
});
