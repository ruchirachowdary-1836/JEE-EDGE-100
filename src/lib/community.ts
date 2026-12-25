import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { HttpError, type SessionUser } from "./auth";
import { hit } from "./rate-limit";
import { boardName } from "./series";
import { postProblem } from "./community-rules";

/** Discussion stays closed while the student has a test running. */
export async function inTest(userId: string) {
  return !!(await db.mockAttempt.findFirst({ where: { userId, status: "IN_PROGRESS", endsAt: { gt: new Date() } }, select: { id: true } }));
}

export async function mayPost(user: SessionUser, ...texts: string[]) {
  if (await inTest(user.id)) throw new HttpError(409, "Finish your test first. The community opens again after you submit.");
  for (const t of texts) { const p = postProblem(t); if (p) throw new HttpError(400, p); }
  const { allowed } = hit(`post:${user.id}`, 20, 3600_000);
  if (!allowed) throw new HttpError(429, "You have posted a lot in the last hour. Take a break and come back.");
}

/** Which threads this person may read: public ones, and those of groups they belong to. */
export const visibleTo = (user: SessionUser): Prisma.ThreadWhereInput =>
  user.role === "ADMIN" ? {} : { hidden: false, OR: [{ groupId: null }, { group: { members: { some: { userId: user.id } } } }] };

export async function openThread(user: SessionUser, id: string) {
  const t = await db.thread.findFirst({ where: { id, ...visibleTo(user) } });
  if (!t) throw new HttpError(404, "This discussion is not available.");
  return t;
}

export const AUTHOR = { select: { id: true, name: true, role: true, profile: { select: { onBoards: true } } } } satisfies Prisma.UserDefaultArgs;
export const authorName = (u: { name: string; role: string; profile: { onBoards: boolean } | null }) => (u.role === "ADMIN" ? "JEE EDGE team" : boardName(u));

export const KIND_LABEL = { DISCUSSION: "Discussion", DOUBT: "Doubt", SOLUTION: "Another way to solve it" } as const;
