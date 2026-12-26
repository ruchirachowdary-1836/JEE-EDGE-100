import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth";
import { body, handler } from "@/lib/api";

export const GET = handler(async () => {
  const user = await apiUser();
  const [list, unread] = await Promise.all([
    db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, kind: true, title: true, body: true, href: true, createdAt: true, readAt: true } }),
    db.notification.count({ where: { userId: user.id, readAt: null } }),
  ]);
  return { list, unread };
});
export const PATCH = handler(async (req) => {
  const user = await apiUser(), input = await body(req, z.object({ id: z.string().max(60).optional() }));
  await db.notification.updateMany({ where: { userId: user.id, readAt: null, ...(input.id ? { id: input.id } : {}) }, data: { readAt: new Date() } });
  return { unread: await db.notification.count({ where: { userId: user.id, readAt: null } }) };
});
