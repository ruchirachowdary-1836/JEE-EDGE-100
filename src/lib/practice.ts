import type { Prisma } from "@prisma/client";
import { z } from "zod";

/** The five difficulty names students choose from, and the question levels behind them. */
export const BANDS = [
  { key: "BEGINNER", label: "Beginner", level: 1 }, { key: "EASY", label: "Easy", level: 2 }, { key: "MODERATE", label: "Moderate", level: 3 },
  { key: "DIFFICULT", label: "Difficult", level: 4 }, { key: "ADVANCED", label: "Advanced", level: 5 },
] as const;
const DIFF_OF: Record<number, "EASY" | "MEDIUM" | "HARD" | undefined> = { 2: "EASY", 3: "MEDIUM", 4: "HARD" };

export const setSchema = z.object({
  subject: z.enum(["physics", "chemistry", "mathematics"]).optional(),
  chapters: z.array(z.string().max(120)).max(60).default([]),
  topics: z.array(z.string().max(120)).max(60).default([]),
  bands: z.array(z.enum(["BEGINNER", "EASY", "MODERATE", "DIFFICULT", "ADVANCED"])).max(5).default([]),
  exam: z.enum(["ANY", "MAIN", "ADVANCED"]).default("ANY"),
  source: z.enum(["ANY", "PRACTICE", "PYQ"]).default("ANY"),
  types: z.array(z.enum(["MCQ", "NUMERICAL", "MULTIPLE", "MATCH", "INTEGER", "PARAGRAPH"])).max(6).default([]),
  only: z.enum(["ALL", "NEW", "WRONG", "BOOKMARKED"]).default("ALL"),
  /** ADAPTIVE follows this student's scores, RANDOM does not */
  order: z.enum(["ADAPTIVE", "RANDOM"]).default("ADAPTIVE"),
  count: z.number().int().min(1).max(60).default(10),
  durationMin: z.number().int().min(1).max(240).nullable().default(null),
});
export type SetFilters = z.infer<typeof setSchema>;

/** Which exam a question suits: its own label, or else its type and level. */
export function examWhere(exam: "MAIN" | "ADVANCED"): Prisma.QuestionWhereInput {
  return exam === "MAIN"
    ? { type: { in: ["MCQ", "NUMERICAL"] }, OR: [{ exam: null }, { exam: { in: ["MAIN", "BOTH"] } }] }
    : { OR: [{ exam: { in: ["ADVANCED", "BOTH"] } }, { exam: null, type: { in: ["MULTIPLE", "MATCH"] } }, { exam: null, level: { gte: 4 } }] };
}

export function setWhere(f: SetFilters): Prisma.QuestionWhereInput {
  const and: Prisma.QuestionWhereInput[] = [];
  if (f.subject) and.push({ subject: { slug: f.subject } });
  if (f.chapters.length) and.push({ chapter: { slug: { in: f.chapters } } });
  if (f.topics.length) and.push({ topic: { slug: { in: f.topics } } });
  if (f.source !== "ANY") and.push({ source: f.source });
  if (f.exam !== "ANY") and.push(examWhere(f.exam));
  if (f.bands.length) { const levels = BANDS.filter((b) => f.bands.includes(b.key)).map((b) => b.level); and.push({ OR: [{ level: { in: levels } }, { level: null, difficulty: { in: levels.flatMap((l) => DIFF_OF[l] ?? []) } }] }); }
  // whole-number answers are picked out by the caller: the database cannot ask for them directly
  if (f.types.length) and.push({ OR: f.types.map((t): Prisma.QuestionWhereInput => (t === "PARAGRAPH" ? { passageId: { not: null } } : t === "INTEGER" ? { type: "NUMERICAL" } : { type: t })) });
  return { publishStatus: "PUBLISHED", reserved: false, AND: and };
}
/** True when the question fits the chosen formats once whole-number answers are told apart. */
export const fitsTypes = (types: string[], q: { type: string; numericalAnswer: number | null; passageId: string | null }) =>
  !types.length || types.some((t) => (t === "PARAGRAPH" ? !!q.passageId : t === "INTEGER" ? q.type === "NUMERICAL" && Number.isInteger(q.numericalAnswer) : q.type === t));

export type Candidate = { id: string; topicId: string | null; level: number | null; passageId: string | null; last: boolean | null };
export type Standing = { score: number; tries: number };
/** Struggling: enough answers to judge, and a low score. These topics start again from the basics. */
export const struggling = (s?: Standing) => !!s && s.tries >= 3 && s.score < 40;
export const wantedLevel = (s?: Standing) => (!s || s.tries < 3 ? 2 : struggling(s) ? 1 : s.score < 55 ? 2 : s.score < 70 ? 3 : s.score < 85 ? 4 : 5);

/**
 * Picks a set. Adaptive: near the level each topic's score calls for, new questions first, then ones last answered
 * wrong, and easier before harder. Questions that share a paragraph stay together.
 */
export function pickSet(pool: Candidate[], standing: Map<string, Standing>, count: number, adaptive: boolean, rand: () => number = Math.random): string[] {
  const rank = (q: Candidate) => (adaptive ? Math.abs((q.level ?? 4) - wantedLevel(standing.get(q.topicId ?? ""))) * 3 + (q.last === null ? 0 : q.last ? 9 : 2) : 0) + rand() * (adaptive ? 2 : 1);
  const best = pool.map((q) => ({ q, r: rank(q) })).sort((a, b) => a.r - b.r).map((x) => x.q);
  const out: Candidate[] = [], used = new Set<string>();
  for (const q of best) {
    if (used.has(q.id)) continue;
    const group = q.passageId ? best.filter((x) => x.passageId === q.passageId) : [q];
    if (out.length && out.length + group.length > count) continue;
    for (const g of group) { used.add(g.id); out.push(g); }
    if (out.length >= count) break;
  }
  if (!adaptive) return out.map((q) => q.id);
  const first = new Map<string, number>();
  out.forEach((q) => { const k = q.passageId ?? q.id; first.set(k, Math.min(first.get(k) ?? 9, q.level ?? 4)); });
  return out.map((q, i) => ({ q, i })).sort((a, b) => first.get(a.q.passageId ?? a.q.id)! - first.get(b.q.passageId ?? b.q.id)! || (a.q.passageId ?? a.q.id).localeCompare(b.q.passageId ?? b.q.id) || a.i - b.i).map((x) => x.q.id);
}
