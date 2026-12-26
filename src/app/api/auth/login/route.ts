import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, verifyPassword, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { clientIp } from "@/lib/rate-limit";
import { blockedShared, clearShared, hitShared } from "@/lib/rate-limit-shared";

const schema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
  /** which sign-in page was used */
  as: z.enum(["STUDENT", "ADMIN"]).optional(),
  remember: z.boolean().default(true),
});

const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60_000;

export const POST = handler(async (req) => {
  const { email, password, as, remember } = await body(req, schema);
  // Throttle failed sign-ins by account and by client address, so neither one email nor one IP can be brute-forced.
  // Only failures count, so many students signing in from one school or hostel network are not locked out.
  const limits: [string, number][] = [[`login:email:${email}`, MAX_FAILURES], [`login:ip:${clientIp(req)}`, MAX_FAILURES * 5]];
  const hitLimit = (await Promise.all(limits.map(([k, n]) => blockedShared(k, n)))).find((b) => b.blocked);
  if (hitLimit) throw new HttpError(429, `Too many failed sign-in attempts. Try again in ${Math.ceil(hitLimit.retryAfterSec / 60)} minutes.`);
  const user = await db.user.findUnique({ where: { email } });
  // Same message for an unknown email and a wrong password, so accounts cannot be enumerated.
  // The admin page gives a student account that same message too.
  if (!user || !(await verifyPassword(password, user.passwordHash)) || (as === "ADMIN" && user.role !== "ADMIN")) {
    for (const [k, n] of limits) await hitShared(k, n, WINDOW_MS);
    throw new HttpError(401, "Incorrect email or password.");
  }
  await clearShared(limits[0][0]);
  if (as === "STUDENT" && user.role === "ADMIN") throw new HttpError(403, "This is an admin account. Use the admin sign-in.");
  await createSession(user.id, remember);
  return { ok: true, role: user.role };
});
