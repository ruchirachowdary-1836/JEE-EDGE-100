import { readFile } from "node:fs/promises";
import path from "node:path";
import papers from "../../content/pyq-papers/papers.json";

export type PyqPaper = (typeof papers)[number];
export const PYQ_PAPERS: PyqPaper[] = papers;

/** Papers grouped by year (newest first) and session, in exam order. */
export function papersByYear(year?: number) {
  const years = [...new Set(PYQ_PAPERS.map((p) => p.year))].filter((y) => !year || y === year).sort((a, b) => b - a);
  return years.map((y) => {
    const list = PYQ_PAPERS.filter((p) => p.year === y).sort((a, b) => a.date.localeCompare(b.date) || a.shift - b.shift);
    return { year: y, count: list.length, sessions: [...new Set(list.map((p) => p.session))].map((session) => ({ session, papers: list.filter((p) => p.session === session) })) };
  });
}

/** Reads a listed paper. The path comes from the list, never from the request. */
export async function readPaper(id: string) {
  const paper = PYQ_PAPERS.find((p) => p.id === id);
  return paper ? { name: path.basename(paper.file), data: await readFile(path.join(process.cwd(), "content", "pyq-papers", paper.file)) } : null;
}
