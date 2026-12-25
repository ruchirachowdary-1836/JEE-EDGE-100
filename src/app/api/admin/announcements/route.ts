import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { body, handler } from "@/lib/api";

export const POST = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const d = await body(req, z.object({ title: z.string().trim().min(3).max(120), body: z.string().trim().max(2000).default(""), days: z.number().int().min(1).max(90).nullable().default(7) }));
  const a = await db.announcement.create({ data: { title: d.title, body: d.body, expiresAt: d.days ? new Date(Date.now() + d.days * 86400_000) : null } });
  await audit(admin, "announcement.create", a.id, d.title);
  return { id: a.id };
});

export const DELETE = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const id = new URL(req.url).searchParams.get("id") ?? "";
  const { count } = await db.announcement.deleteMany({ where: { id } });
  if (!count) throw new HttpError(404, "Announcement not found.");
  await audit(admin, "announcement.delete", id);
  return { ok: true };
});
