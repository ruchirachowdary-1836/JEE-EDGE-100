import type { ExamPattern } from "./config";

export type MarkScheme = ExamPattern["marks"];
export type QType = "MCQ" | "NUMERICAL" | "MULTIPLE" | "MATCH";
/** Marks per question type; used by JEE Advanced papers. `partial` gives +1 per correct option when no wrong one is chosen. */
export type TypeMarks = Record<QType, { correct: number; wrong: number; partial?: boolean }>;
export type PaperMarks = { marks: MarkScheme; types?: TypeMarks };

export function isNumericalCorrect(response: number, answer: number, tolerance: number) {
  return Math.abs(response - answer) <= Math.max(tolerance, 1e-9);
}

type Q = { type: QType; numericalAnswer: number | null; numericalTolerance: number; options: { id: string; isCorrect: boolean }[] };
type R = { selectedOptionId: string | null; selectedOptionIds?: string[]; numericalResponse: number | null };

/** The most a question can earn. */
export function maxMarks(type: QType, paper: PaperMarks) {
  return paper.types?.[type].correct ?? paper.marks.correct;
}

/** JEE Main marking by default; per-type JEE Advanced marking when the paper carries `types`. */
export function marksFor(q: Q, r: R, scheme: MarkScheme, types?: TypeMarks): { attempted: boolean; isCorrect: boolean | null; marks: number } {
  const blank = { attempted: false, isCorrect: null, marks: scheme.unattempted };
  if (types && q.type === "MULTIPLE") {
    const t = types.MULTIPLE, picked = new Set(r.selectedOptionIds ?? []), right = new Set(q.options.filter((o) => o.isCorrect).map((o) => o.id));
    if (!picked.size) return blank;
    if ([...picked].some((id) => !right.has(id))) return { attempted: true, isCorrect: false, marks: t.wrong };
    if (picked.size === right.size) return { attempted: true, isCorrect: true, marks: t.correct };
    return { attempted: true, isCorrect: false, marks: t.partial ? picked.size : t.wrong };
  }
  const correct = types?.[q.type].correct ?? scheme.correct;
  if (q.type !== "NUMERICAL") {
    if (!r.selectedOptionId) return blank;
    const ok = q.options.some((o) => o.id === r.selectedOptionId && o.isCorrect);
    return { attempted: true, isCorrect: ok, marks: ok ? correct : types?.[q.type].wrong ?? scheme.incorrectMcq };
  }
  if (r.numericalResponse === null || r.numericalResponse === undefined || Number.isNaN(r.numericalResponse)) return blank;
  const ok = q.numericalAnswer !== null && isNumericalCorrect(r.numericalResponse, q.numericalAnswer, q.numericalTolerance);
  return { attempted: true, isCorrect: ok, marks: ok ? correct : types?.NUMERICAL.wrong ?? scheme.incorrectNumerical };
}

/**
 * Ranking used for every ranked test: marks, then accuracy, then less time used. Equal on all three share a rank.
 * Percentile = share of participants with marks at or below this student's, the same form as an NTA percentile but
 * only among the people who took this test.
 */
export function rankList<T extends { score: number; accuracy: number; usedSec: number }>(rows: T[]): (T & { rank: number; percentile: number })[] {
  const key = (r: T) => `${r.score}|${r.accuracy}|${r.usedSec}`;
  const sorted = [...rows].sort((a, b) => b.score - a.score || b.accuracy - a.accuracy || a.usedSec - b.usedSec);
  let rank = 0, last = "";
  return sorted.map((r, i) => {
    if (key(r) !== last) { rank = i + 1; last = key(r); }
    return { ...r, rank, percentile: Math.round((rows.filter((x) => x.score <= r.score).length / rows.length) * 10000) / 100 };
  });
}
