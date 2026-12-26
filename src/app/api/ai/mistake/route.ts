import { z } from "zod";
import { fullStatement } from "@/lib/statement";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { ask, HOUSE_STYLE } from "@/lib/ai";
import { blockDuringMock } from "@/lib/questions";
import { readPicture } from "@/lib/picture";

const schema = z.object({ questionId: z.string().max(80), working: z.string().trim().max(6000).default(""), image: z.string().max(4_200_000).optional() })
  .refine((v) => v.working.length >= 10 || v.image, "Type your working or add a photo of it.");
const KINDS = ["Conceptual error", "Calculation error", "Formula mix-up", "Unit error", "Sign error", "Misread question", "Wrong assumption", "No error found"] as const;
const shape = z.object({ kind: z.enum(KINDS), line: z.string(), why: z.string(), fix: z.string() });
const CATEGORY: Record<string, "CONCEPTUAL" | "CALCULATION" | "FORMULA_SELECTION" | "INTERPRETATION"> = { "Conceptual error": "CONCEPTUAL", "Wrong assumption": "CONCEPTUAL", "Calculation error": "CALCULATION", "Unit error": "CALCULATION", "Sign error": "CALCULATION", "Formula mix-up": "FORMULA_SELECTION", "Misread question": "INTERPRETATION" };

/** Reads the student's own working against the checked solution and points at the first line that goes wrong. */
export const POST = handler(async (req) => {
  const user = await apiUser();
  const input = await body(req, schema);
  const entry = await db.mistakeEntry.findUnique({ where: { userId_questionId: { userId: user.id, questionId: input.questionId } }, include: { question: { include: { options: { orderBy: { order: "asc" } }, passage: true } } } });
  if (!entry) throw new HttpError(404, "This question is not in your notebook.");
  await blockDuringMock(user.id, input.questionId);
  const q = entry.question;
  const r = await ask({
    userId: user.id, kind: "mistake", effort: "medium",
    system: `You find the first line where a student's working goes wrong. Compare it with the checked solution, but accept any other valid method. "line" quotes that line or describes the place. "why" says in one or two sentences what is wrong with it. "fix" is one habit that would have prevented it. If the working is correct as far as it goes, use "No error found" and say what is left to do.\n\n${HOUSE_STYLE}`,
    schema: { type: "object", additionalProperties: false, required: ["kind", "line", "why", "fix"], properties: { kind: { type: "string", enum: [...KINDS] }, line: { type: "string" }, why: { type: "string" }, fix: { type: "string" } } },
    turns: [{ role: "user", image: input.image ? readPicture(input.image) : undefined, text: `<question>\n${fullStatement(q)}\n${q.options.map((o) => `(${o.label}) ${o.text}`).join("\n")}\n</question>\n<reference title="Checked solution">\nAnswer: ${entry.correctAnswer}\n${q.solution}\n</reference>\nThe student answered: ${entry.selectedAnswer || "nothing"}\n<notes title="The student's working">\n${input.working || "See the photo."}\n</notes>` }],
  });
  const parsed = shape.safeParse(safeJson(r.text));
  if (!parsed.success) throw new HttpError(502, "The AI's answer came back in the wrong form. Try again.");
  const category = CATEGORY[parsed.data.kind];
  if (category && entry.categoryBy !== "STUDENT") await db.mistakeEntry.update({ where: { id: entry.id }, data: { category, categoryBy: "AI" } });
  return parsed.data;
});
function safeJson(s: string): unknown { try { return JSON.parse(s); } catch { return null; } }
