/** Chooses the day's tasks from what the student's record says needs doing. Pure, so it can be tested. */
export type DailyKind = "TEST" | "REVISION" | "MISTAKES" | "WEAK" | "PLAN" | "QUESTIONS";
export type DailyDraft = { key: string; kind: DailyKind; title: string; detail: string; href: string; minutes: number; goal: number; refId: string | null; order: number };
export type DailyFacts = {
  dueCards: number; dueMistakes: number;
  /** topics going wrong, worst first */
  weak: { id: string; slug: string; name: string; score: number; wrong: number }[];
  /** what the study plan has for today */
  plan: { id: string; title: string; detail: string; kind: string; minutes: number; chapterSlug: string | null }[];
  /** a scheduled test open today that has not been taken */
  test: { id: string; title: string; minutes: number } | null;
  questionTarget: number; level: string;
};
const PLAN_HREF: Record<string, (slug: string | null) => string> = { STUDY: (s) => (s ? `/chapter/${s}` : "/syllabus"), PRACTICE: (s) => (s ? `/chapter/${s}` : "/gym"), PYQ: () => "/pyq", REVISION: () => "/revision", MOCK: () => "/exams", BUFFER: () => "/plan" };

export function draftDay(f: DailyFacts): DailyDraft[] {
  const out: Omit<DailyDraft, "order">[] = [];
  if (f.dueCards) { const goal = Math.min(30, f.dueCards); out.push({ key: "revision", kind: "REVISION", title: `Review ${goal} flashcard${goal === 1 ? "" : "s"}`, detail: `${f.dueCards} due now.`, href: "/revision", minutes: Math.max(3, Math.round(goal * 0.5)), goal, refId: null }); }
  if (f.dueMistakes) { const goal = Math.min(8, f.dueMistakes); out.push({ key: "mistakes", kind: "MISTAKES", title: `Retry ${goal} old mistake${goal === 1 ? "" : "s"}`, detail: `${f.dueMistakes} due in your notebook.`, href: "/mistakes", minutes: goal * 3, goal, refId: null }); }
  // a student who is still building foundations gets one recovery topic at a time
  for (const t of f.weak.slice(0, f.level === "BEGINNER" ? 1 : 2)) out.push({ key: `weak:${t.slug}`, kind: "WEAK", title: `Recover ${t.name}`, detail: `Score ${t.score}, ${t.wrong} wrong this month. ${t.score < 40 ? "Read the lesson, then answer 5 questions." : "Answer 5 questions at your level."}`, href: `/path/${t.slug}`, minutes: t.score < 40 ? 35 : 20, goal: 5, refId: t.id });
  for (const p of f.plan.filter((x) => x.kind !== "BUFFER")) out.push({ key: `plan:${p.id}`, kind: "PLAN", title: p.title, detail: p.detail, href: (PLAN_HREF[p.kind] ?? (() => "/plan"))(p.chapterSlug), minutes: p.minutes, goal: 0, refId: p.id });
  if (f.test) out.push({ key: `test:${f.test.id}`, kind: "TEST", title: `Take the ${f.test.title.replace(/,.*$/, "").toLowerCase()}`, detail: "Closes tonight.", href: `/exam-check/${f.test.id}`, minutes: f.test.minutes, goal: 1, refId: f.test.id });
  out.push({ key: "questions", kind: "QUESTIONS", title: `Answer ${f.questionTarget} questions`, detail: "Your daily target. Every answer today counts, wherever you give it.", href: "/practice", minutes: Math.round(f.questionTarget * 2), goal: f.questionTarget, refId: null });
  return out.map((t, order) => ({ ...t, order }));
}

/** Later in the day only new kinds of work are added, so the list does not grow under the student. */
export function additions(have: { key: string; kind: string }[], draft: DailyDraft[]) {
  const keys = new Set(have.map((h) => h.key)), weak = have.filter((h) => h.kind === "WEAK").length;
  let room = Math.max(0, 2 - weak);
  return draft.filter((d) => !keys.has(d.key) && (d.kind !== "WEAK" || have.length === 0 || room-- > 0));
}
