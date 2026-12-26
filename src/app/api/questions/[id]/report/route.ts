import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { mayOpen } from "@/lib/questions";
import { hit } from "@/lib/rate-limit";
import { REPORT_REASONS } from "@/lib/report-reasons";

const schema = z.object({ reason: z.enum(Object.keys(REPORT_REASONS) as [keyof typeof REPORT_REASONS]), detail: z.string().trim().max(1000).default("") });

/** A student says something is wrong with a question. One report per student and question; sending again updates it. */
export const POST = handler<{ params: { id: string } }>(async (req, { params }) => {
  const user = await apiUser(), input = await body(req, schema);
  if (!hit(`qreport:${user.id}`, 20, 3600_000).allowed) throw new HttpError(429, "You have sent many reports in the last hour. Try again later.");
  const q = await db.question.findFirst({ where: { id: params.id, publishStatus: "PUBLISHED" }, select: { id: true } });
  if (!q || !(await mayOpen(user.id, q.id))) throw new HttpError(404, "Question not found.");
  if (input.reason === "OTHER" && input.detail.length < 5) throw new HttpError(400, "Say what is wrong in a few words.");
  await db.questionReport.upsert({ where: { userId_questionId: { userId: user.id, questionId: q.id } }, create: { userId: user.id, questionId: q.id, ...input }, update: { ...input, status: "OPEN", response: "", handledAt: null, handledBy: null, createdAt: new Date() } });
  return { ok: true };
});
