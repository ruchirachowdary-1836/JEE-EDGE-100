import { strFromU8, unzipSync } from "fflate";

/** Reads a .csv file into rows. Handles quotes, commas and line breaks inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [[]]; let cell = "", quoted = false;
  const t = text.replace(/^\ufeff/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === ",") { rows[rows.length - 1].push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; rows[rows.length - 1].push(cell); cell = ""; rows.push([]); }
    else cell += c;
  }
  if (quoted) throw new Error("A quote mark in the file is never closed.");
  rows[rows.length - 1].push(cell);
  return rows.filter((r) => r.some((x) => x.trim()));
}

const decode = (s: string) => s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d))).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const texts = (xml: string) => [...xml.replace(/<rPh[\s\S]*?<\/rPh>/g, "").matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decode(m[1])).join("");

/** Reads the first sheet of an Excel .xlsx file into rows of text. */
export function parseXlsx(bytes: Uint8Array): string[][] {
  let size = 0;
  let files: Record<string, Uint8Array>;
  try { files = unzipSync(bytes, { filter: (f) => { const want = /^xl\/(sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(f.name); if (want && (size += f.originalSize) > 50_000_000) throw new Error("big"); return want; } }); }
  catch (e) { throw new Error((e as Error).message === "big" ? "This file is too large." : "This is not an Excel .xlsx file. Save it as .xlsx or .csv and try again."); }
  const sheet = Object.keys(files).filter((n) => n.includes("worksheets/")).sort((a, b) => Number(/\d+/.exec(a)![0]) - Number(/\d+/.exec(b)![0]))[0];
  if (!sheet) throw new Error("There is no sheet in this file.");
  const shared = files["xl/sharedStrings.xml"] ? [...strFromU8(files["xl/sharedStrings.xml"]).matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>|<si\s*\/>/g)].map((m) => texts(m[1] ?? "")) : [];
  const rows: string[][] = [];
  for (const r of strFromU8(files[sheet]).matchAll(/<row\b[^>]*?(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const row: string[] = [];
    for (const c of (r[1] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = /\br="([A-Z]+)\d+"/.exec(c[1])?.[1], kind = /\bt="(\w+)"/.exec(c[1])?.[1], inner = c[2] ?? "", v = /<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/.exec(inner)?.[1] ?? "";
      const at = ref ? [...ref].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1 : row.length;
      row[at] = kind === "s" ? shared[Number(v)] ?? "" : kind === "inlineStr" ? texts(inner) : kind === "b" ? (v === "1" ? "TRUE" : "FALSE") : decode(v);
    }
    rows.push(Array.from(row, (x) => x ?? ""));
  }
  return rows.filter((r) => r.some((x) => x.trim()));
}

export const COLUMNS = ["source", "type", "chapterSlug", "topicSlug", "level", "difficulty", "statement", "optionA", "optionB", "optionC", "optionD", "correct", "whyA", "whyB", "whyC", "whyD", "numericalAnswer", "tolerance", "solution", "conceptTested", "formulaUsed", "whyFormula", "altMethod", "commonMistakes", "approxTimeSec", "pyqYear", "pyqSession", "pyqShift", "pyqDate", "sourceAttribution", "exam", "passageTitle", "passageBody"] as const;

/** Turns sheet rows, with the column names in the first row, into questions for the importer. The server checks each one. */
export function rowsToQuestions(rows: string[][]) {
  const head = (rows[0] ?? []).map((h) => h.trim().toLowerCase());
  const col = Object.fromEntries(COLUMNS.map((c) => [c, head.indexOf(c.toLowerCase())]));
  const missing = ["type", "chapterSlug", "difficulty", "statement", "solution"].filter((c) => col[c] < 0);
  if (missing.length) throw new Error(`The first row must hold the column names. Missing: ${missing.join(", ")}.`);
  return rows.slice(1).map((r) => {
    const get = (c: (typeof COLUMNS)[number]) => (col[c] < 0 ? "" : (r[col[c]] ?? "").trim());
    const num = (c: (typeof COLUMNS)[number]) => { const v = get(c); return v === "" ? null : Number(v); };
    const right = new Set(get("correct").toUpperCase().split(/[^A-D]+/).filter(Boolean).flatMap((x) => [...x]));
    const type = get("type").toUpperCase() || "MCQ";
    // Excel stores dates as the number of days since 30 December 1899
    const day = get("pyqDate"), date = /^\d{5}$/.test(day) ? new Date(Date.UTC(1899, 11, 30) + Number(day) * 86400_000).toISOString().slice(0, 10) : day;
    return {
      source: get("source").toUpperCase() || "PRACTICE", type, chapterSlug: get("chapterSlug"), topicSlug: get("topicSlug") || null, level: num("level"), difficulty: get("difficulty").toUpperCase(), statement: get("statement"),
      options: type === "NUMERICAL" ? [] : (["A", "B", "C", "D"] as const).flatMap((L) => (get(`option${L}`) ? [{ text: get(`option${L}`), isCorrect: right.has(L), explanation: get(`why${L}`) }] : [])),
      numericalAnswer: num("numericalAnswer"), ...(num("tolerance") !== null ? { numericalTolerance: num("tolerance") } : {}), solution: get("solution"), conceptTested: get("conceptTested"), formulaUsed: get("formulaUsed"), whyFormula: get("whyFormula"), altMethod: get("altMethod") || null, commonMistakes: get("commonMistakes"),
      ...(num("approxTimeSec") !== null ? { approxTimeSec: num("approxTimeSec") } : {}), pyqYear: num("pyqYear"), pyqSession: get("pyqSession") || null, pyqShift: get("pyqShift") || null, pyqDate: date || null, sourceAttribution: get("sourceAttribution") || null,
      exam: get("exam").toUpperCase() || null, passageTitle: get("passageTitle") || null, passageBody: get("passageBody") || null,
    };
  });
}
