/** Turns a student's own text into study notes without AI. It only selects and rearranges; it never adds a fact. */
export const DOC_KINDS = { REVISION: "Revision notes", CONCEPTS: "Important concepts", FORMULAS: "Formula sheet", CARDS: "Flashcards", MINDMAP: "Mind map", QUIZ: "Quick quiz" } as const;
export type DocKind = keyof typeof DOC_KINDS;

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
/** Lines and sentences, never cutting inside $…$. */
function pieces(text: string) {
  return text.replace(/\r/g, "").split("\n").flatMap((l) => {
    const line = l.trim();
    if (!line) return [];
    if (/^(#{1,6}\s|[-*•]\s|\d+[.)]\s)/.test(line) || line.length < 90) return [line];
    const out: string[] = []; let from = 0, math = false;
    for (let i = 0; i < line.length; i++) {
      if (line[i] === "$") math = !math;
      else if (!math && /[.?!]/.test(line[i]) && line[i + 1] === " " && i - from > 20) { out.push(line.slice(from, i + 1)); from = i + 2; }
    }
    return [...out, line.slice(from)];
  }).map(clean).filter(Boolean);
}
const isHead = (l: string) => /^#{1,6}\s/.test(l) || (l.length < 60 && !/[.:;,=$]/.test(l) && /^[A-Z0-9]/.test(l) && l.split(" ").length <= 8 && !/^[-*•]/.test(l)) || (/^[^=$]{3,60}:$/.test(l));
const strip = (l: string) => l.replace(/^#{1,6}\s+|^[-*•]\s+|^\d+[.)]\s+/, "").replace(/:$/, "").trim();
const isFormula = (l: string) => /\$[^$]*[=<>≤≥∝][^$]*\$/.test(l) || /\\(d?frac|int|sum)/.test(l) || (/[A-Za-zα-ωΑ-Ω)\]]\s*[=∝]\s*[-+(√∫½0-9A-Za-zα-ωΑ-Ω]/.test(l) && l.length < 160);
const DEF = /^\**([A-Z][^.:=$]{2,60}?)\**\s*(?:is defined as|is called|refers to|means|is the|is a|is an|are the|:|—|–)\s*(.{12,})$/;
/** "**Impulse** is force multiplied by time." */
const BOLD = /^\*\*([^*:$]{2,60}):?\*\*:?\s*(?:is|are|means|:|—|–|-)?\s*(.{12,})$/;
const KEY = /\b(must|always|never|only|because|therefore|maximum|minimum|constant|conserved|proportional|equal|law|principle|theorem|condition|note|important|independent|depends)\b/i;

function sections(text: string) {
  const out: { title: string; lines: string[] }[] = [];
  for (const l of pieces(text)) {
    if (isHead(l)) out.push({ title: strip(l), lines: [] });
    else { if (!out.length) out.push({ title: "Main points", lines: [] }); out[out.length - 1].lines.push(strip(l)); }
  }
  return out.filter((s) => s.lines.length);
}
export function cards(text: string) {
  const out: { q: string; a: string }[] = [];
  for (const s of sections(text)) for (const l of s.lines) {
    const d = BOLD.exec(l) ?? DEF.exec(l.replace(/\*\*/g, ""));
    if (d) out.push({ q: `What is ${/^[A-Z][a-z]/.test(d[1]) ? d[1][0].toLowerCase() + d[1].slice(1) : d[1]}?`, a: l });
    else if (isFormula(l)) { const name = /^([^=$:]{3,60}):/.exec(l)?.[1]; out.push({ q: name ? `Write the formula: ${name}` : `Write the formula from “${s.title}”`, a: l }); }
  }
  return out.slice(0, 40);
}
/** Blanks out one key word per sentence. The answer is the student's own sentence. */
export function quiz(text: string) {
  const names = new Map<string, number>();
  for (const w of text.replace(/\$[^$]*\$/g, " ").match(/\b[a-z]{6,}\b/gi) ?? []) names.set(w.toLowerCase(), (names.get(w.toLowerCase()) ?? 0) + 1);
  const dull = new Set("because therefore between through without another always should number constant called defined following different example important question however whether".split(" "));
  return sections(text).flatMap((s) => s.lines).filter((l) => l.length > 40 && l.length < 260 && KEY.test(l)).flatMap((l) => {
    const pick = (l.replace(/\$[^$]*\$/g, " ").match(/\b[a-z]{6,}\b/gi) ?? []).filter((w) => !dull.has(w.toLowerCase())).sort((a, b) => (names.get(b.toLowerCase()) ?? 0) - (names.get(a.toLowerCase()) ?? 0) || b.length - a.length)[0];
    return pick ? [{ q: l.replace(new RegExp(`\\b${pick}\\b`), "______"), a: pick }] : [];
  }).slice(0, 15);
}

/** Cards and quizzes are stored as "Q: … / A: …" blocks so they stay editable as plain text. */
export const pack = (list: { q: string; a: string }[]) => list.map((c) => `Q: ${c.q}\nA: ${c.a}`).join("\n\n");
export const unpack = (body: string) => body.split(/\n\s*\n/).flatMap((b) => { const m = /^Q:\s*([\s\S]+?)\nA:\s*([\s\S]+)$/.exec(b.trim()); return m ? [{ q: m[1].trim(), a: m[2].trim() }] : []; });

export function cut(text: string, kind: DocKind): string {
  const secs = sections(text);
  const list = (pickLine: (l: string) => boolean, max: number) => secs.map((s) => ({ t: s.title, l: s.lines.filter(pickLine).slice(0, max) })).filter((s) => s.l.length).map((s) => `**${s.t}**\n\n${s.l.map((x) => `- ${x}`).join("\n")}`).join("\n\n");
  if (kind === "FORMULAS") return list(isFormula, 20);
  if (kind === "CONCEPTS") return list((l) => DEF.test(l.replace(/\*\*/g, "")) || KEY.test(l), 6);
  if (kind === "CARDS") return pack(cards(text));
  if (kind === "QUIZ") return pack(quiz(text));
  if (kind === "MINDMAP") return secs.map((s) => `- ${s.title}\n${s.lines.slice(0, 5).map((l) => `  - ${l.length > 90 && !l.includes("$") ? `${l.slice(0, 87)}…` : l}`).join("\n")}`).join("\n");
  return list((l) => DEF.test(l.replace(/\*\*/g, "")) || isFormula(l) || KEY.test(l), 8) || list(() => true, 4);
}
