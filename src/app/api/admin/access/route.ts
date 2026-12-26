import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { body, handler } from "@/lib/api";

/** Gives or removes premium access by hand. No payment is involved. */
export const PATCH = handler(async (req) => {
  const admin = await apiUser("ADMIN"), { userId, tier, days } = await body(req, z.object({ userId: z.string().min(1), tier: z.enum(["FREE", "PREMIUM"]), days: z.number().int().min(1).max(1100).nullable().default(null) }));
  if (!(await db.user.findUnique({ where: { id: userId }, select: { id: true } }))) throw new HttpError(404, "Account not found.");
  const data = { tier, source: "ADMIN", startsAt: new Date(), endsAt: tier === "PREMIUM" && days ? new Date(Date.now() + days * 86400_000) : null };
  await db.subscription.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  await audit(admin, "account.access", `user:${userId}`, `${tier}${days ? ` for ${days} days` : ""}`);
  return { ok: true };
});
