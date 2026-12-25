/**
 * Year-wise full mock papers (2022–2026) for the static edition.
 *
 * Each paper follows the JEE Main pattern of its year:
 *  - 2022, 2023, 2024: per subject 20 MCQ + 10 numerical (attempt any 5) → 90 questions, 75 counted, 300 marks.
 *  - 2025, 2026: per subject 20 MCQ + 5 numerical, all compulsory → 75 questions, 300 marks.
 * Marking +4 / −1 / 0 in both sections, 3 hours.
 *
 * The questions are the platform's own original questions (the project never invents or "recalls" exam
 * questions). Selection is deterministic per year, spreads each section across chapters and avoids
 * reusing a question in another paper while the bank allows it.
 */
import { MOCKS_2027 } from "@content/mocks-2027";
import { CHAPTERS, MOCK_2027_QUESTIONS, QUESTIONS, type SiteQuestion } from "@site/lib/data";

export type MockPaper = {
  year: number;
  slug: string;
  title: string;
  patternShort: string;
  pattern: string[];
  total: number;
  counted: number;
  maxMarks: number;
  durationSec: number;
  /** numericals that may be answered per subject (null = all compulsory) */
  numericalCap: number | null;
  ids: string[];
  reused: number;
};

const SUBJECTS = ["physics", "chemistry", "mathematics"] as const;
const SPECS = [
  { year: 2022, mcq: 20, num: 10, cap: 5 },
  { year: 2023, mcq: 20, num: 10, cap: 5 },
  { year: 2024, mcq: 20, num: 10, cap: 5 },
  { year: 2025, mcq: 20, num: 5, cap: null },
  { year: 2026, mcq: 20, num: 5, cap: null },
];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const weight = new Map(CHAPTERS.map((c) => [c.slug, c.planWeight]));
const usage = new Map<string, number>();

function pick(pool: SiteQuestion[], n: number, rand: () => number) {
  const scored = pool.map((q) => ({ q, k: (usage.get(q.id) ?? 0) * 100 + (q.level === 1 ? 5 : 0) - (weight.get(q.chapterSlug) ?? 1) * 0.5 + rand() * 4 }));
  scored.sort((a, b) => a.k - b.k);
  const chosen: SiteQuestion[] = [];
  const chapters = new Set<string>();
  // pass 1: one question per chapter, pass 2: fill up
  for (const { q } of scored) { if (chosen.length >= n) break; if (!chapters.has(q.chapterSlug)) { chosen.push(q); chapters.add(q.chapterSlug); } }
  for (const { q } of scored) { if (chosen.length >= n) break; if (!chosen.includes(q)) chosen.push(q); }
  return chosen;
}

const isIntNumerical = (q: SiteQuestion) => q.type === "NUMERICAL" && Number.isInteger(q.answer);

export const MOCK_PAPERS: MockPaper[] = SPECS.map((spec) => {
  const rand = rng(spec.year * 7919);
  const ids: string[] = [];
  let reused = 0;
  for (const subject of SUBJECTS) {
    const inSubject = QUESTIONS.filter((q) => q.subject === subject);
    const mcq = pick(inSubject.filter((q) => q.type === "MCQ"), spec.mcq, rand);
    const num = pick(inSubject.filter(isIntNumerical), spec.num, rand);
    for (const q of [...mcq, ...num]) {
      if (usage.get(q.id)) reused++;
      usage.set(q.id, (usage.get(q.id) ?? 0) + 1);
      ids.push(q.id);
    }
  }
  const total = ids.length;
  const counted = spec.cap ? 3 * (spec.mcq + spec.cap) : total;
  return {
    year: spec.year,
    slug: String(spec.year),
    title: `JEE Main ${spec.year} pattern · Full mock`,
    patternShort: spec.cap ? `${spec.mcq} MCQ + ${spec.num} numerical (any ${spec.cap}) per subject` : `${spec.mcq} MCQ + ${spec.num} numerical per subject`,
    pattern: spec.cap
      ? [
        `${total} questions: Physics, Chemistry and Mathematics, ${spec.mcq + spec.num} each.`,
        `Section A: ${spec.mcq} single-correct MCQs per subject (all compulsory).`,
        `Section B: ${spec.num} numerical-value questions per subject — answer any ${spec.cap}. Once ${spec.cap} are answered, the rest lock until you clear one.`,
        `${counted} questions are evaluated for a maximum of ${counted * 4} marks.`,
      ]
      : [
        `${total} questions: Physics, Chemistry and Mathematics, ${spec.mcq + spec.num} each, all compulsory.`,
        `Section A: ${spec.mcq} single-correct MCQs per subject. Section B: ${spec.num} numerical-value questions per subject (integer answers).`,
        `Maximum ${total * 4} marks.`,
      ],
    total,
    counted,
    maxMarks: counted * 4,
    durationSec: 3 * 3600,
    numericalCap: spec.cap,
    ids,
    reused,
  };
});

/** JEE Main 2027 full mocks: 75 fresh questions each, none shared with the Gym or with each other. */
export const PAPERS_2027: (MockPaper & { name: string })[] = MOCKS_2027.map((m) => {
  const ids = MOCK_2027_QUESTIONS.filter((q) => q.id.startsWith(`m${m.slug}-`)).map((q) => q.id);
  return {
    year: 2027, slug: m.slug, name: m.name, title: `JEE Main 2027 expected pattern · ${m.name}`, patternShort: "20 MCQ + 5 numerical per subject",
    pattern: [
      "75 questions: Physics, Chemistry and Mathematics, 25 each, all compulsory.",
      "Section A: 20 single-correct MCQs per subject. Section B: 5 numerical-value questions per subject (integer answers).",
      "Medium-to-hard paper on the 2027 syllabus. No calculator. Take it at 9 AM or 3 PM to match the real shifts.",
    ],
    total: ids.length, counted: ids.length, maxMarks: ids.length * 4, durationSec: 3 * 3600, numericalCap: null, ids, reused: 0,
  };
});
export const ALL_PAPERS: MockPaper[] = [...PAPERS_2027, ...MOCK_PAPERS];
export const paperBySlug = (slug: string) => ALL_PAPERS.find((p) => p.slug === slug);
