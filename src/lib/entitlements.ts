import "server-only";
import { db } from "./db";
import { getSettings } from "./config";
import { HttpError } from "./auth";
import { allowed, FEATURE_LABEL, isPremium, type Feature } from "./features";

/** What this student may use. No payment is taken anywhere; an administrator sets the tier by hand for now. */
export async function accessFor(userId: string) {
  const [{ plans, ai }, sub] = await Promise.all([getSettings(), db.subscription.findUnique({ where: { userId } })]);
  const premium = isPremium(sub);
  return { plansOn: plans.enabled, premium, endsAt: sub?.endsAt ?? null, aiLimit: plans.enabled && premium ? Math.max(ai.dailyLimit, plans.premiumAiLimit) : ai.dailyLimit, can: (f: Feature) => allowed(f, plans, premium) };
}
export const aiLimitFor = async (userId: string) => (await accessFor(userId)).aiLimit;

export async function requireFeature(user: { id: string; role: string }, f: Feature) {
  if (user.role === "ADMIN" || (await accessFor(user.id)).can(f)) return;
  throw new HttpError(403, `${FEATURE_LABEL[f]} is part of premium access.`);
}
