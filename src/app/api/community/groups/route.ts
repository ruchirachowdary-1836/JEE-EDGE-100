import { randomBytes } from "crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { mayPost } from "@/lib/community";
import { MAX_GROUPS, MAX_MEMBERS, newCode } from "@/lib/community-rules";
import { hit } from "@/lib/rate-limit";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), name: z.string().trim().min(3, "Use at least 3 letters.").max(60) }),
  z.object({ action: z.literal("join"), code: z.string().trim().toUpperCase().length(8, "The code has 8 letters and numbers.") }),
  z.object({ action: z.literal("leave"), groupId: z.string() }),
]);

export const POST = handler(async (req) => {
  const user = await apiUser();
  const d = await body(req, schema);
  if (d.action === "leave") {
    const g = await db.studyGroup.findUnique({ where: { id: d.groupId }, include: { members: { orderBy: { joinedAt: "asc" } } } });
    if (!g?.members.some((m) => m.userId === user.id)) throw new HttpError(404, "Group not found.");
    const rest = g.members.filter((m) => m.userId !== user.id);
    await db.groupMember.delete({ where: { groupId_userId: { groupId: g.id, userId: user.id } } });
    // the group passes to whoever joined next; with nobody left it is no longer reachable, so it goes
    if (!rest.length) await db.studyGroup.delete({ where: { id: g.id } });
    else if (g.ownerId === user.id) await db.studyGroup.update({ where: { id: g.id }, data: { ownerId: rest[0].userId } });
    return { ok: true };
  }
  if ((await db.groupMember.count({ where: { userId: user.id } })) >= MAX_GROUPS) throw new HttpError(400, `You can be in up to ${MAX_GROUPS} groups. Leave one first.`);
  if (d.action === "create") {
    await mayPost(user, d.name);
    const g = await db.studyGroup.create({ data: { name: d.name, code: newCode(randomBytes(8)), ownerId: user.id, members: { create: { userId: user.id } } } });
    return { id: g.id };
  }
  if (!hit(`join:${user.id}`, 10, 3600_000).allowed) throw new HttpError(429, "Too many tries. Wait an hour and check the code with your friend.");
  const g = await db.studyGroup.findUnique({ where: { code: d.code }, include: { _count: { select: { members: true } } } });
  if (!g) throw new HttpError(404, "No group has that code.");
  if (g._count.members >= MAX_MEMBERS) throw new HttpError(409, "That group is full.");
  await db.groupMember.upsert({ where: { groupId_userId: { groupId: g.id, userId: user.id } }, create: { groupId: g.id, userId: user.id }, update: {} });
  return { id: g.id };
});
