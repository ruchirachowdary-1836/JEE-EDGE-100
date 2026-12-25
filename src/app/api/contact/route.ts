import { z } from "zod";
import { db } from "@/lib/db";
import { HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { clientIp, hit } from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(120),
  message: z.string().trim().min(10, "Write at least 10 characters").max(4000),
});

export const POST = handler(async (req) => {
  const data = await body(req, schema);
  if (!hit(`contact:ip:${clientIp(req)}`, 5, 3600_000).allowed) throw new HttpError(429, "Too many messages. Try again in an hour.");
  await db.contactMessage.create({ data });
  return { ok: true };
});
