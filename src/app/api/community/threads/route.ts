import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { mayPost } from "@/lib/community";
import { mayOpen } from "@/lib/questions";

const schema = z.object({
  kind: z.enum(["DISCUSSION", "DOUBT", "SOLUTION"]).default("DISCUSSION"),
  title: z.string().trim().min(5, "Write a title of at least 5 letters.").max(140),
  body: z.string().trim().min(10, "Write a little more, at least 10 letters.").max(5000),
  chapterSlug: z.string().max(100).optional(),
  subject: z.enum(["physics", "chemistry", "mathematics", ""]).default(""),
  questionId: z.string().max(60).optional(),
  groupId: z.string().max(60).optional(),
});

export const POST = handler(async (req) => {
  const user = await apiUser();
  const d = await body(req, schema);
  await mayPost(user, d.title, d.body);
  let { subject, chapterSlug } = d;
  if (d.questionId) {
    const q = await db.question.findFirst({ where: { id: d.questionId, publishStatus: "PUBLISHED" }, select: { id: true, subject: { select: { slug: true } }, chapter: { select: { slug: true } } } });
    if (!q || !(await mayOpen(user.id, q.id))) throw new HttpError(404, "Question not found.");
    subject = q.subject.slug as typeof subject; chapterSlug = q.chapter.slug;
  } else if (chapterSlug) {
    const c = await db.chapter.findUnique({ where: { slug: chapterSlug }, select: { subject: { select: { slug: true } } } });
    if (!c) throw new HttpError(404, "Chapter not found.");
    subject = c.subject.slug as typeof subject;
  }
  if (d.kind === "SOLUTION" && !d.questionId) throw new HttpError(400, "Open a question first, then share your solution to it.");
  if (d.groupId && !(await db.groupMember.findUnique({ where: { groupId_userId: { groupId: d.groupId, userId: user.id } } }))) throw new HttpError(403, "Join the group before posting in it.");
  const t = await db.thread.create({ data: { userId: user.id, kind: d.kind, title: d.title, body: d.body, subject, chapterSlug: chapterSlug || null, questionId: d.questionId || null, groupId: d.groupId || null } });
  return { id: t.id };
});
