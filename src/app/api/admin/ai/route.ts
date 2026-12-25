import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { body, handler } from "@/lib/api";
import { ask, HOUSE_STYLE } from "@/lib/ai";
import { questionSchema } from "@/lib/admin-schemas";
import { blockers } from "@/lib/question-checks";
import { syncOptions } from "@/lib/options";

export const maxDuration = 120;
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("draft"), topicSlug: z.string().min(1), level: z.number().int().min(1).max(5), type: z.enum(["MCQ", "NUMERICAL"]), count: z.number().int().min(1).max(5), wish: z.string().trim().max(500).default("") }),
  z.object({ action: z.literal("check"), questionId: z.string().min(1) }),
]);
const str = { type: "string" }, json = (s: string): unknown => { try { return JSON.parse(s); } catch { return null; } };

/** AI help for administrators. Drafts are saved unpublished and unreviewed; nothing written here reaches a student by itself. */
export const POST = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const d = await body(req, schema);
  if (d.action === "check") {
    const q = await db.question.findUnique({ where: { id: d.questionId }, include: { options: { orderBy: { order: "asc" } } } });
    if (!q) throw new HttpError(404, "Question not found.");
    const key = q.type === "NUMERICAL" ? String(q.numericalAnswer) : q.options.filter((o) => o.isCorrect).map((o) => o.label).join(", ");
    const r = await ask({
      userId: admin.id, kind: "admin-check", effort: "high", maxTokens: 12000,
      system: `You check one exam question before it is published. First solve it yourself from the statement alone. Then compare with the stored answer and read the stored solution line by line. "myAnswer" is your answer. "agrees" is true only if the stored answer is right. "problems" lists every real error, ambiguity or missing condition, each in one sentence, and is empty when there are none.\n\n${HOUSE_STYLE}`,
      schema: { type: "object", additionalProperties: false, required: ["myAnswer", "agrees", "problems"], properties: { myAnswer: str, agrees: { type: "boolean" }, problems: { type: "array", items: str } } },
      turns: [{ role: "user", text: `<question>\n${q.statement}\n${q.matchLists ? JSON.stringify(q.matchLists) : ""}\n${q.options.map((o) => `(${o.label}) ${o.text}`).join("\n")}\n</question>\n<reference title="Stored answer and solution">\nAnswer: ${key}\n${q.solution}\n</reference>` }],
    });
    const out = z.object({ myAnswer: z.string(), agrees: z.boolean(), problems: z.array(z.string()) }).safeParse(json(r.text));
    if (!out.success) throw new HttpError(502, "The AI's answer came back in the wrong form. Try again.");
    await audit(admin, "ai.check", `question:${q.id}`, out.data.agrees ? "agrees" : "disagrees");
    return out.data;
  }
  const topic = await db.topic.findUnique({ where: { slug: d.topicSlug }, include: { chapter: true } });
  if (!topic) throw new HttpError(404, "Topic not found.");
  const item = { type: "object", additionalProperties: false, required: ["statement", "options", "numericalAnswer", "solution", "conceptTested", "formulaUsed", "whyFormula", "commonMistakes", "approxTimeSec"], properties: { statement: str, options: { type: "array", items: { type: "object", additionalProperties: false, required: ["text", "isCorrect", "explanation"], properties: { text: str, isCorrect: { type: "boolean" }, explanation: str } } }, numericalAnswer: { type: ["number", "null"] }, solution: str, conceptTested: str, formulaUsed: str, whyFormula: str, commonMistakes: str, approxTimeSec: { type: "integer" } } };
  const r = await ask({
    userId: admin.id, kind: "admin-draft", effort: "high", maxTokens: 16000,
    system: `You draft original JEE questions for an administrator who will check them. Write new questions in your own words; never reproduce a past-paper or textbook question. Levels: 1 direct use of one idea, 2 two steps, 3 typical JEE Main, 4 hard JEE Main, 5 JEE Advanced style. ${d.type === "MCQ" ? "Give exactly 4 options with exactly one correct, each wrong one the result of a real mistake, and explain every option. Set numericalAnswer to null." : "The answer must be a whole number. Leave options empty."} Solve each question twice by different routes before writing it down.\n\n${HOUSE_STYLE}`,
    schema: { type: "object", additionalProperties: false, required: ["questions"], properties: { questions: { type: "array", items: item } } },
    turns: [{ role: "user", text: `Write ${d.count} ${d.type === "MCQ" ? "single-correct" : "numerical"} question(s) at level ${d.level} on "${topic.name}" (chapter: ${topic.chapter.name}). Subtopics: ${topic.subtopics.join(", ")}.${d.wish ? `\nThe administrator asks for: ${d.wish}` : ""}` }],
  });
  const list = z.object({ questions: z.array(z.record(z.unknown())).min(1).max(5) }).safeParse(json(r.text));
  if (!list.success) throw new HttpError(502, "The AI's answer came back in the wrong form. Try again.");
  let saved = 0; const dropped: string[] = [];
  for (const [i, raw] of list.data.questions.entries()) {
    const q = questionSchema.safeParse({ ...raw, source: "PRACTICE", type: d.type, chapterSlug: topic.chapter.slug, topicSlug: topic.slug, level: d.level, difficulty: d.level <= 2 ? "EASY" : d.level === 3 ? "MEDIUM" : "HARD" });
    const bad = q.success ? blockers({ ...q.data, numericalAnswer: q.data.numericalAnswer ?? null, matchLists: null, level: d.level, pyqYear: null, sourceAttribution: null }) : ["It did not fit the question format."];
    if (!q.success || bad.length) { dropped.push(`Question ${i + 1}: ${bad.join(" ")}`); continue; }
    const v = q.data;
    const row = await db.question.create({ data: { source: "PRACTICE", type: v.type, subjectId: topic.chapter.subjectId, chapterId: topic.chapterId, topicId: topic.id, level: d.level, difficulty: v.difficulty, statement: v.statement, numericalAnswer: v.type === "NUMERICAL" ? v.numericalAnswer : null, solution: v.solution, conceptTested: v.conceptTested, formulaUsed: v.formulaUsed, whyFormula: v.whyFormula, commonMistakes: v.commonMistakes, approxTimeSec: v.approxTimeSec, publishStatus: "DRAFT", reviewStatus: "PENDING", reviewNote: "Drafted with AI. Solve it yourself before publishing." } });
    await syncOptions(db, row.id, v.type === "NUMERICAL" ? [] : v.options);
    saved++;
  }
  await audit(admin, "ai.draft", topic.slug, `${saved} saved, ${dropped.length} dropped`);
  return { saved, dropped };
});
