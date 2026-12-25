import { z } from "zod";
import { HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { passwordSchema } from "@/lib/password";
import { redeemReset } from "@/lib/password-reset";
import { clientIp, hit } from "@/lib/rate-limit";

const schema = z.object({ token: z.string().min(20).max(200), password: passwordSchema });

export const POST = handler(async (req) => {
  const { token, password } = await body(req, schema);
  if (!hit(`reset:ip:${clientIp(req)}`, 30, 3600_000).allowed) throw new HttpError(429, "Too many requests. Try again in an hour.");
  await redeemReset(token, password);
  return { ok: true };
});
