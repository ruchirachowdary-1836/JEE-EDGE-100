import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { handler } from "@/lib/api";
import { blockDuringMock } from "@/lib/questions";
import { splitSteps } from "@/lib/steps";

const useful = (s: string) => s.replace(/[—–\-\s.]/g, "").length > 1;

/** Walks through a bank question from its checked solution, one step at a time. No AI is involved. */
export const GET = handler<{ params: { id: string } }>(async (req, { params }) => {
  const user = await apiUser();
  const q = await db.question.findFirst({ where: { id: params.id, publishStatus: "PUBLISHED" }, select: { id: true, conceptTested: true, formulaUsed: true, whyFormula: true, solution: true } });
  if (!q) throw new HttpError(404, "Question not found.");
  await blockDuringMock(user.id, q.id);
  const steps = [
    { ask: "Which idea is this question about? Say it in your own words before you look.", body: q.conceptTested },
    { ask: "Which formula connects what you know to what you need?", body: q.formulaUsed },
    { ask: "Why does that formula apply here?", body: q.whyFormula },
    ...splitSteps(q.solution).map((body, i, all) => ({ ask: i === 0 ? "Write the first line of the working yourself. What is it?" : i === all.length - 1 ? "Finish it. What do you get?" : "What comes next?", body })),
  ].filter((s) => useful(s.body));
  const n = Math.max(0, Math.min(steps.length, Number(new URL(req.url).searchParams.get("shown")) || 0));
  return { total: steps.length, shown: steps.slice(0, n), next: steps[n]?.ask ?? null };
});
