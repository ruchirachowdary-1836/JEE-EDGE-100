import { z } from "zod";
import { HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { requestReset } from "@/lib/password-reset";
import { clientIp, hit } from "@/lib/rate-limit";

const schema = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email address") });

/** Always answers the same way, so it cannot be used to find out who has an account. */
export const POST = handler(async (req) => {
  const { email } = await body(req, schema);
  if (!hit(`forgot:ip:${clientIp(req)}`, 20, 3600_000).allowed) throw new HttpError(429, "Too many requests. Try again in an hour.");
  await requestReset(email);
  return { ok: true };
});
