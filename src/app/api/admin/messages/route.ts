import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";

export const PATCH = handler(async (req) => {
  await apiUser("ADMIN");
  const { id, handled } = await body(req, z.object({ id: z.string().min(1), handled: z.boolean() }));
  const { count } = await db.contactMessage.updateMany({ where: { id }, data: { handledAt: handled ? new Date() : null } });
  if (!count) throw new HttpError(404, "Message not found.");
  return { ok: true };
});

export const DELETE = handler(async (req) => {
  await apiUser("ADMIN");
  const { count } = await db.contactMessage.deleteMany({ where: { id: new URL(req.url).searchParams.get("id") ?? "" } });
  if (!count) throw new HttpError(404, "Message not found.");
  return { ok: true };
});
