import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { body, handler } from "@/lib/api";

const schema = z.object({ type: z.enum(["thread", "reply"]), id: z.string().min(1), action: z.enum(["keep", "hide", "show", "lock", "unlock", "pin", "unpin", "verify", "unverify", "delete"]) });

export const POST = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const { type, id, action } = await body(req, schema);
  const row = type === "thread" ? await db.thread.findUnique({ where: { id } }) : await db.reply.findUnique({ where: { id } });
  if (!row) throw new HttpError(404, "That post is gone.");
  const isThread = type === "thread";
  if (isThread ? ["verify", "unverify"].includes(action) : ["lock", "unlock", "pin", "unpin"].includes(action)) throw new HttpError(400, "That does not apply to this post.");
  if (action === "delete") await (isThread ? db.thread.delete({ where: { id } }) : db.reply.delete({ where: { id } }));
  else {
    if (action === "keep" || action === "show" || action === "hide") {
      const hidden = action === "hide";
      await (isThread ? db.thread.update({ where: { id }, data: { hidden } }) : db.reply.update({ where: { id }, data: { hidden } }));
      await db.report.updateMany({ where: { handledAt: null, ...(isThread ? { threadId: id } : { replyId: id }) }, data: { handledAt: new Date() } });
    } else if (isThread) await db.thread.update({ where: { id }, data: action === "lock" || action === "unlock" ? { locked: action === "lock" } : { pinned: action === "pin" } });
    else await db.reply.update({ where: { id }, data: { verified: action === "verify" } });
  }
  await audit(admin, `community.${action}`, `${type} ${id}`, action === "delete" ? row.body.slice(0, 300) : "");
  return { ok: true };
});
