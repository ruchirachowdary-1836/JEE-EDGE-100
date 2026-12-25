import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { audit } from "@/lib/audit";
import { issueReset } from "@/lib/password-reset";

const roleSchema = z.object({ userId: z.string().min(1), role: z.enum(["STUDENT", "ADMIN"]) });

/** Changes a role. Admins cannot change their own, so at least one always remains. */
export const PATCH = handler(async (req) => {
  const me = await apiUser("ADMIN");
  const { userId, role } = await body(req, roleSchema);
  if (userId === me.id) throw new HttpError(400, "You cannot change your own role.");
  const { count } = await db.user.updateMany({ where: { id: userId }, data: { role } });
  if (!count) throw new HttpError(404, "Account not found.");
  await db.session.deleteMany({ where: { userId } });
  await audit(me, "account.role", `user:${userId}`, role);
  return { ok: true };
});

/** Issues a one-time password reset link. The token is returned once and never stored in readable form. */
export const POST = handler(async (req) => {
  const me = await apiUser("ADMIN");
  const { userId } = await body(req, z.object({ userId: z.string().min(1) }));
  const { token, expiresAt } = await issueReset(userId);
  await audit(me, "account.reset-link", `user:${userId}`);
  // after the #, so the token never reaches server logs or a Referer header
  return { path: `/reset-password#${token}`, expiresAt };
});
