import type { ReadinessWeights } from "./config";

/** Pure sums behind the readiness score, so they can be tested. It is a study measure, not a prediction of rank. */
export type Exam = "MAIN" | "ADVANCED";
export type PartKey = keyof ReadinessWeights;
/** `value` is 0 to 100, or null when there is nothing to measure yet. An empty part counts as 0 in the total. */
export type Part = { key: PartKey; label: string; value: number | null; weight: number; points: number; basis: string };
export type Readiness = { exam: Exam; score: number; parts: Part[]; measured: number };

export const PART_LABEL: Record<PartKey, string> = { syllabus: "Syllabus mastery", mocks: "Mock tests", accuracy: "Accuracy", consistency: "Consistency", revision: "Revision done", speed: "Speed" };
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export type Evidence = {
  /** chapter scores with their planning weight; untouched chapters are in the list with 0 */
  chapters: { score: number; weight: number }[];
  /** percent of marks in the last full papers of this exam, newest first */
  papers: number[];
  /** latest answers of the kind this exam asks, newest first */
  answers: { ok: boolean; sec: number; target: number }[];
  /** days with saved study in the last 14 */
  activeDays: number;
  /** revision finished in the last 14 days, and revision overdue now */
  revised: number; overdue: number;
};
export const ENOUGH_ANSWERS = 30;

export function readiness(exam: Exam, e: Evidence, w: ReadinessWeights): Readiness {
  const weight = e.chapters.reduce((a, c) => a + c.weight, 0), last = e.answers.slice(0, 100), right = last.filter((a) => a.ok), timed = right.filter((a) => a.sec > 0 && a.target > 0);
  const papers = e.papers.slice(0, 5), started = e.chapters.some((c) => c.score > 0), paper = exam === "MAIN" ? "full JEE Main papers" : "full JEE Advanced papers";
  const value: Record<PartKey, [number | null, string]> = {
    syllabus: [started && weight ? e.chapters.reduce((a, c) => a + c.score * c.weight, 0) / weight : null, `Chapter scores, heavier chapters counting more. Untouched chapters count as 0 (${e.chapters.filter((c) => c.score > 0).length} of ${e.chapters.length} started).`],
    mocks: [papers.length ? papers.reduce((a, p) => a + Math.max(0, p), 0) / papers.length : null, papers.length ? `Average share of marks in your last ${papers.length} ${paper}.` : `No ${paper} taken yet.`],
    // few answers prove little, so accuracy grows into its full value over the first 30
    accuracy: [last.length ? (right.length / last.length) * 100 * Math.min(1, last.length / ENOUGH_ANSWERS) : null, last.length ? `${right.length} of your last ${last.length} right${last.length < ENOUGH_ANSWERS ? `. Counts in full from ${ENOUGH_ANSWERS} answers` : ""}.` : "No answers yet."],
    consistency: [e.activeDays ? (e.activeDays / 14) * 100 : null, `Studied on ${e.activeDays} of the last 14 days.`],
    revision: [e.revised + e.overdue ? (e.revised / (e.revised + e.overdue)) * 100 : null, e.revised + e.overdue ? `${e.revised} reviews done in 14 days, ${e.overdue} waiting now.` : "Nothing has come up for revision yet."],
    speed: [timed.length >= 5 ? (timed.filter((a) => a.sec <= a.target).length / timed.length) * 100 : null, timed.length >= 5 ? "Share of right answers given within the question's usual time." : "Needs 5 right answers with a time."],
  };
  const parts = (Object.keys(PART_LABEL) as PartKey[]).map((key) => { const v = value[key][0] === null ? null : clamp(value[key][0]!); return { key, label: PART_LABEL[key], value: v, weight: w[key], points: Math.round(((v ?? 0) * w[key]) / 10) / 10, basis: value[key][1] }; });
  return { exam, score: clamp(parts.reduce((a, p) => a + ((p.value ?? 0) * p.weight) / 100, 0)), parts, measured: parts.filter((p) => p.value !== null).reduce((a, p) => a + p.weight, 0) };
}

/** What would raise the score most: the parts with the most points still missing. */
export const gains = (r: Readiness) => [...r.parts].map((p) => ({ ...p, missing: Math.round(p.weight - p.points) })).filter((p) => p.missing > 0).sort((a, b) => b.missing - a.missing);
