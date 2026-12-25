import katex from "katex";

export type Checkable = {
  id: string; type: string; source: string; statement: string; solution: string; numericalAnswer: number | null; matchLists: unknown;
  level: number | null; pyqYear: number | null; sourceAttribution: string | null; options: { text: string; isCorrect: boolean; explanation: string }[];
};

/** Problems that would mislead a student. A question with any of these cannot be published. */
export function blockers(q: Omit<Checkable, "id">): string[] {
  const out: string[] = [], right = q.options.filter((o) => o.isCorrect).length;
  if (q.type === "NUMERICAL") { if (q.numericalAnswer === null) out.push("The numerical answer is missing."); }
  else {
    if (q.options.length < 2) out.push("It needs at least two options.");
    if (q.type === "MULTIPLE" ? right < 1 : right !== 1) out.push(q.type === "MULTIPLE" ? "No option is marked correct." : "Exactly one option must be correct.");
    if (new Set(q.options.map((o) => squash(o.text))).size !== q.options.length) out.push("Two options are the same.");
    if (q.type === "MATCH" && !q.matchLists) out.push("The two lists to match are missing.");
  }
  if (q.source === "PYQ" && (!q.pyqYear || !q.sourceAttribution)) out.push("The year or the source of this past question is missing.");
  for (const [name, t] of [["question", q.statement], ["solution", q.solution], ...q.options.map((o, i) => [`option ${String.fromCharCode(65 + i)}`, o.text])]) { const m = mathProblem(t); if (m) out.push(`The ${name} has broken maths: ${m}`); }
  return out;
}

/** Worth a look, but no reason to hold the question back. */
export function warnings(q: Checkable): string[] {
  const out: string[] = [];
  if (q.solution.trim().length < 60) out.push("The solution is very short.");
  if (q.type !== "NUMERICAL" && q.options.some((o) => !o.explanation.trim())) out.push("Some options have no explanation.");
  if (q.source === "PRACTICE" && !q.level) out.push("It has no level, so it does not appear in the Question Gym.");
  return out;
}

export function mathProblem(text: string): string | null {
  if ((text.match(/(?<!\\)\$/g)?.length ?? 0) % 2) return "a $ sign is not closed";
  for (const m of text.matchAll(/\$\$([\s\S]+?)\$\$|\$([^$]+)\$/g)) try { katex.renderToString(m[1] ?? m[2], { throwOnError: true, strict: "ignore" }); } catch (e) { return (e as Error).message.replace(/^KaTeX parse error:\s*/, "").slice(0, 120); }
  return null;
}

const squash = (s: string) => s.toLowerCase().replace(/\s+/g, "").replace(/[.,;:?!]/g, "");
const words = (s: string) => s.toLowerCase().replace(/\\[a-z]+/g, " ").match(/[a-z]{3,}/g) ?? [];
const numbers = (s: string) => (s.match(/\d+(?:\.\d+)?/g) ?? []).sort().join(" ");

/**
 * Pairs of questions that say the same thing. "Same" means identical text; "Alike" means nearly the same words.
 * Two questions with the same words and different numbers are alike only when asked for: that is how practice sets work.
 */
export function duplicates(list: { id: string; statement: string; options: { text: string }[] }[]) {
  const pairs: { a: string; b: string; kind: "Same" | "Alike"; score: number }[] = [];
  const exact = new Map<string, string[]>();
  const items = list.map((q) => { const full = `${q.statement} ${q.options.map((o) => o.text).join(" ")}`; const k = squash(full); exact.set(k, [...(exact.get(k) ?? []), q.id]); return { id: q.id, k, set: new Set(words(q.statement)), nums: numbers(full) }; });
  for (const ids of exact.values()) for (let i = 1; i < ids.length; i++) pairs.push({ a: ids[0], b: ids[i], kind: "Same", score: 1 });
  // only compare questions that share a less common word
  const byWord = new Map<string, number[]>();
  items.forEach((x, i) => x.set.forEach((w) => byWord.set(w, [...(byWord.get(w) ?? []), i])));
  const seen = new Set<number>();
  items.forEach((x, i) => {
    seen.clear();
    for (const w of [...x.set].sort((a, b) => byWord.get(a)!.length - byWord.get(b)!.length).slice(0, 4)) for (const j of byWord.get(w)!) if (j > i) seen.add(j);
    for (const j of seen) {
      const y = items[j]; if (x.k === y.k || x.set.size < 6 || y.set.size < 6) continue;
      let both = 0; for (const w of x.set) if (y.set.has(w)) both++;
      const score = both / (x.set.size + y.set.size - both);
      if (score >= 0.85 && x.nums === y.nums) pairs.push({ a: x.id, b: y.id, kind: "Alike", score });
    }
  });
  return pairs.sort((a, b) => b.score - a.score);
}
