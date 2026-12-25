import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { handler } from "@/lib/api";
import { blockDuringMock } from "@/lib/questions";

/** Two nudges taken from the question's own solution notes. Neither contains the answer. */
export const GET = handler<{ params: { id: string } }>(async (_req, { params }) => {
  const user = await apiUser();
  const q = await db.question.findFirst({ where: { id: params.id, publishStatus: "PUBLISHED" }, select: { id: true, conceptTested: true, formulaUsed: true } });
  if (!q) throw new HttpError(404, "Question not found.");
  await blockDuringMock(user.id, q.id);
  const useful = (s: string) => s.replace(/[—–\-\s.]/g, "").length > 1;
  return { hints: [{ title: "Think about", body: q.conceptTested }, { title: "You will need", body: q.formulaUsed }].filter((h) => useful(h.body)) };
});
