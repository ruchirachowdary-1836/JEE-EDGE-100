import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { body, handler } from "@/lib/api";
import { notify } from "@/lib/notify";

const schema = z.object({ questionId: z.string().min(1), status: z.enum(["FIXED", "DECLINED"]), response: z.string().trim().max(1000).default(""), unpublish: z.boolean().default(false) });

/** Closes every open report on a question and tells the students who sent them. */
export const PATCH = handler(async (req) => {
  const admin = await apiUser("ADMIN"), input = await body(req, schema);
  const open = await db.questionReport.findMany({ where: { questionId: input.questionId, status: "OPEN" }, select: { id: true, userId: true } });
  if (!open.length) throw new HttpError(404, "There are no open reports on this question.");
  await db.questionReport.updateMany({ where: { id: { in: open.map((r) => r.id) } }, data: { status: input.status, response: input.response, handledAt: new Date(), handledBy: admin.email } });
  if (input.unpublish) await db.question.update({ where: { id: input.questionId }, data: { publishStatus: "DRAFT", reviewStatus: "CHANGES_REQUESTED" } });
  for (const r of open) await notify(r.userId, [{ key: `report:${r.id}:${Date.now()}`, kind: "REPORT", title: input.status === "FIXED" ? "A question you reported was corrected" : "Your question report was checked", body: input.response || (input.status === "FIXED" ? "Thank you for telling us." : "We looked at it and found no mistake."), href: input.unpublish ? "" : `/q/${input.questionId}` }]);
  await audit(admin, "question.report", `question:${input.questionId}`, `${input.status}${input.unpublish ? ", unpublished" : ""}, ${open.length} report(s)`);
  return { closed: open.length };
});
