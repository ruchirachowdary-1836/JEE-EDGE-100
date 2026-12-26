import { z } from "zod";
import { fullStatement } from "@/lib/statement";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { ask, aiState, HOUSE_STYLE } from "@/lib/ai";
import { answerText } from "@/lib/exam";
import { readPicture } from "@/lib/picture";
import { blockDuringMock } from "@/lib/questions";
import { search } from "@/lib/search";
import { hitShared } from "@/lib/rate-limit-shared";
import { LEVEL_PROMPT, SURE_PROMPT, readSureness } from "@/lib/doubt-levels";

const schema = z.object({
  mode: z.enum(["EXPLAIN", "GUIDE"]),
  level: z.enum(["BEGINNER", "MAIN", "ADVANCED"]).default("MAIN"),
  turns: z.array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().trim().min(1).max(12_000) })).min(1).max(15, "This conversation is long. Start a new one."),
  image: z.string().max(4_200_000).optional(),
  questionId: z.string().max(80).optional(),
});

const EXPLAIN = `You solve doubts. Answer in this order, leaving out any part that does not apply: **Concept** (the idea being used, in one to three sentences, naming the JEE chapter it belongs to), **Formula** (what is used and why it applies here), **Steps** (numbered), **Answer** (with unit), **Another way** (only if it is shorter or a real check), **Watch out** (the mistake students most often make here).`;
const GUIDE = `You are a Socratic tutor. Do not give the answer or a full solution unless the student asks for the full solution in so many words. Each reply: say briefly what is right or wrong in what the student just wrote, then ask one question that moves them one step forward. Start from the idea, then the formula, then the setup, then the calculation. If the student is stuck twice on the same step, give that one step and ask about the next. Keep each reply under 90 words. When the student reaches the answer, confirm it and name the key idea in one sentence.`;

export const POST = handler(async (req) => {
  const user = await apiUser();
  if (!(await hitShared(`doubt:${user.id}`, 12, 60_000)).allowed) throw new HttpError(429, "Slow down a little. Try again in a minute.");
  const input = await body(req, schema);
  const last = input.turns[input.turns.length - 1];
  if (last.role !== "user" || input.turns.some((t, i) => t.role !== (i % 2 ? "assistant" : "user"))) throw new HttpError(400, "The conversation is out of order. Start a new one.");
  // a live test comes first: no help while its clock is running
  if (await db.mockAttempt.findFirst({ where: { userId: user.id, status: "IN_PROGRESS", endsAt: { gt: new Date() } }, select: { id: true } })) throw new HttpError(409, "You have a test in progress. Finish or submit it first.");

  let bank = "";
  let topicText = "";
  if (input.questionId) {
    const q = await db.question.findFirst({ where: { id: input.questionId, publishStatus: "PUBLISHED" }, include: { options: { orderBy: { order: "asc" } }, topic: true, passage: true } });
    if (!q) throw new HttpError(404, "Question not found.");
    await blockDuringMock(user.id, q.id);
    topicText = `${q.topic?.name ?? ""} ${q.conceptTested}`;
    bank = `<question>\n${fullStatement(q)}\n${q.options.map((o) => `(${o.label}) ${o.text}`).join("\n")}\n</question>\n<reference title="Checked solution, for your eyes only in tutor mode">\nAnswer: ${answerText(q).right}\n${q.solution}\n</reference>\n\n`;
  }
  const asked = input.turns.filter((t) => t.role === "user").map((t) => t.text).join("\n");
  const found = await search(`${topicText} ${asked}`);
  const state = await aiState(user.id);
  const related = { notes: found.notes.map(({ title, href }) => ({ title, href })), questions: found.questions.filter((q) => q.id !== input.questionId).map(({ title, href, text }) => ({ title, href, text: text.slice(0, 400) })) };
  if (!state.on) return { text: null, related, ai: state };

  const refs = found.notes.slice(0, 2).map((n) => `<reference title="${n.title}">\n${n.text.slice(0, 3000)}\n</reference>`).join("\n");
  const image = input.image ? readPicture(input.image) : undefined;
  const turns = input.turns.map((t, i) => (i === 0 ? { ...t, text: `${refs}\n\n${bank}${t.text}`.trim(), image } : t));
  // the reference text belongs to the first turn, so later turns do not repeat it
  const r = await ask({ userId: user.id, kind: `doubt:${input.mode}:${input.level}`, system: `${input.mode === "GUIDE" ? GUIDE : EXPLAIN}\n\n${LEVEL_PROMPT[input.level]}\n\n${HOUSE_STYLE}\nUse the reference notes when they apply and ignore them when they do not.\n${SURE_PROMPT}`, turns, effort: input.mode === "GUIDE" ? "low" : "medium" });
  const answer = readSureness(r.text);
  return { text: answer.text, sure: answer.sure, doubt: answer.why, cached: r.cached, related, ai: await aiState(user.id) };
});
