import "server-only";
import { createHash } from "node:crypto";
import { db } from "./db";

/**
 * Fixed-window limiter kept in the database, so it holds across restarts and several server processes. Used where that
 * matters: signing in and AI requests. Keys are hashed, so no email or address is stored.
 */
export async function hitShared(key: string, limit: number, windowMs: number) {
  const id = createHash("sha256").update(key).digest("hex");
  const [r] = await db.$queryRaw<{ count: number; wait: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${id}, 1, (now() AT TIME ZONE 'UTC') + ${windowMs}::int * interval '1 millisecond')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" <= (now() AT TIME ZONE 'UTC') THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" <= (now() AT TIME ZONE 'UTC') THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
    RETURNING "count", CEIL(EXTRACT(EPOCH FROM ("resetAt" - (now() AT TIME ZONE 'UTC'))))::int AS "wait"`;
  if (Math.random() < 0.01) await db.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } });
  return { allowed: r.count <= limit, retryAfterSec: Math.max(1, r.wait) };
}

const idOf = (key: string) => createHash("sha256").update(key).digest("hex");
/** Is the key over its limit right now? Does not count as a hit. */
export async function blockedShared(key: string, limit: number) {
  const r = await db.rateLimit.findUnique({ where: { key: idOf(key) } });
  const wait = r ? r.resetAt.getTime() - Date.now() : 0;
  return { blocked: !!r && wait > 0 && r.count >= limit, retryAfterSec: Math.max(1, Math.ceil(wait / 1000)) };
}
export const clearShared = (key: string) => db.rateLimit.deleteMany({ where: { key: idOf(key) } });
