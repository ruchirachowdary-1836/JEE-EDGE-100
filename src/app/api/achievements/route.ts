import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth";
import { handler } from "@/lib/api";

/** The unlock animation has been shown. */
export const POST = handler(async () => {
  const user = await apiUser();
  await db.userAchievement.updateMany({ where: { userId: user.id, seenAt: null }, data: { seenAt: new Date() } });
  return { ok: true };
});
