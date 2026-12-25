import "server-only";
import { db } from "./db";

type Doc = { kind: "question" | "note"; id: string; title: string; href: string; text: string; words: Map<string, number>; length: number };
let index: { at: number; docs: Doc[]; df: Map<string, number> } | null = null;

const STOP = new Set("the a an of to in is are and or for with on at by from as be it its this that which what when how find given if then than into will has have was were can each two one three find value values calculate determine please help solve question why does not do between same using use equal text dfrac frac left right displaystyle mathrm times cdot quad begin end".split(" "));
const ALIAS: Record<string, string> = { shm: "simple harmonic motion", emf: "electromotive force", pe: "potential energy", ke: "kinetic energy", mot: "molecular orbital theory", aod: "applications of derivatives", ncert: "" };
export function words(s: string) {
  const plain = s.toLowerCase().replace(/\\[a-z]+/g, " ").replace(/[^a-z0-9α-ω\s-]/g, " ").split(/[\s-]+/).flatMap((w) => (ALIAS[w] !== undefined ? ALIAS[w].split(" ") : [w]));
  return plain.filter((w) => w.length > 2 && !STOP.has(w) && !/^\d+$/.test(w)).map((w) => (w.length > 4 ? w.replace(/(ies)$/, "y").replace(/(ing|ed|es|s)$/, "") : w));
}

/** A small search index over published notes and practice questions, rebuilt every ten minutes. */
async function load() {
  if (index && Date.now() - index.at < 600_000) return index;
  const [notes, questions] = await Promise.all([
    db.note.findMany({ where: { publishStatus: "PUBLISHED" }, select: { sections: true, topic: { select: { slug: true, name: true } } } }),
    db.question.findMany({ where: { publishStatus: "PUBLISHED", reserved: false }, select: { id: true, statement: true, conceptTested: true, topic: { select: { name: true } }, chapter: { select: { name: true } } } }),
  ]);
  const doc = (kind: Doc["kind"], id: string, title: string, href: string, text: string, boost: string): Doc => {
    const m = new Map<string, number>();
    const list = words(text);
    for (const w of list) m.set(w, (m.get(w) ?? 0) + 1);
    for (const w of words(boost)) m.set(w, (m.get(w) ?? 0) + 4);
    return { kind, id, title, href, text, words: m, length: list.length + 1 };
  };
  const docs = [
    ...notes.flatMap((n) => (n.sections as { key: string; title: string; body: string }[]).filter((s) => ["concept", "theory", "definitions", "principles", "formulas", "derivations", "specialCases", "traps", "misconceptions"].includes(s.key)).map((s) => doc("note", `${n.topic.slug}~${s.key}`, `${n.topic.name}: ${s.title}`, `/topic/${n.topic.slug}#${s.key}`, s.body, n.topic.name))),
    ...questions.map((q) => doc("question", q.id, q.topic?.name ?? q.chapter.name, `/q/${q.id}`, q.statement, `${q.conceptTested} ${q.topic?.name ?? ""}`)),
  ];
  const df = new Map<string, number>();
  for (const d of docs) for (const w of d.words.keys()) df.set(w, (df.get(w) ?? 0) + 1);
  return (index = { at: Date.now(), docs, df });
}

export type Found = { id: string; title: string; href: string; text: string; score: number };
export async function search(query: string): Promise<{ notes: Found[]; questions: Found[] }> {
  const { docs, df } = await load();
  const q = [...new Set(words(query))];
  if (!q.length) return { notes: [], questions: [] };
  const idf = (w: string) => Math.log(1 + docs.length / (1 + (df.get(w) ?? 0)));
  const best = q.reduce((a, w) => a + idf(w), 0);
  const rank = (kind: Doc["kind"], n: number) => docs.filter((d) => d.kind === kind).map((d) => {
    let score = 0;
    for (const w of q) { const tf = d.words.get(w); if (tf) score += (idf(w) * (tf * 2.2)) / (tf + 1.2 * (0.4 + (0.6 * d.length) / 90)); }
    return { id: d.id, title: d.title, href: d.href, text: d.text, score: Math.round((score / best) * 100) / 100 };
  }).filter((d) => d.score > 0.35).sort((a, b) => b.score - a.score).slice(0, n);
  return { notes: rank("note", 4), questions: rank("question", 5) };
}
