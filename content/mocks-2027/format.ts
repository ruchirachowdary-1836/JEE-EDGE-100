import type { QuestionSeed } from "../types";

/**
 * Compact form for full-mock questions. `ans` is either the integer answer (Section B) or four options with the CORRECT
 * ONE FIRST; the site shuffles options for display (see pages-site/lib/data.ts).
 */
export type MockQ = { topic: string; difficulty: "MEDIUM" | "HARD"; statement: string; ans: number | [string, string, string, string]; solution: string };
export const q = (topic: string, d: "M" | "H", statement: string, ans: MockQ["ans"], solution: string): MockQ => ({ topic, difficulty: d === "H" ? "HARD" : "MEDIUM", statement, ans, solution });

export const toSeed = (m: MockQ): QuestionSeed => ({
  topic: m.topic, level: m.difficulty === "HARD" ? 5 : 4, difficulty: m.difficulty, type: typeof m.ans === "number" ? "NUMERICAL" : "MCQ", statement: m.statement,
  ...(typeof m.ans === "number" ? { answer: m.ans, tolerance: 0.01 } : { options: m.ans.map((text, i) => ({ text, correct: i === 0, why: "" })) }),
  solution: m.solution, concept: "", formula: "", whyFormula: "", mistakes: "", time: 144,
});
export type Mock2027 = { slug: string; name: string; physics: MockQ[]; chemistry: MockQ[]; mathematics: MockQ[] };
