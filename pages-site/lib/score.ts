/** Marks a finished test. Pure: used in the browser and again on the server, so stored marks never rely on the client's arithmetic. */
import { marksFor } from "@/lib/scoring";
import type { ReportInput } from "@/lib/report";
import type { SiteQuestion } from "@site/lib/data";
import type { TestRec } from "@site/lib/progress";

const SCHEME = { correct: 4, incorrectMcq: -1, incorrectNumerical: -1, unattempted: 0 };
export type Marked = { id: string; title: string; ids: string[]; durationSec: number; resp: Record<string, { opt: number | null; num: string } | undefined>; numericalCap?: number | null; qTime?: Record<string, number>; kind?: string };

export function scoreTest(active: Marked, byId: Map<string, SiteQuestion>, usedSec: number, t = Date.now()): TestRec {
  const rec: TestRec = { id: active.id, t, title: active.title, durationSec: active.durationSec, usedSec, score: 0, max: 0, correct: 0, incorrect: 0, unattempted: 0, perSubject: {}, answers: {}, qTime: active.qTime ?? {}, kind: active.kind };
  const cap = active.numericalCap ?? null;
  const numCount: Record<string, number> = {};
  const numAnswered: Record<string, number> = {};
  for (const id of active.ids) { const q = byId.get(id)!; if (q.type === "NUMERICAL") numCount[q.subject] = (numCount[q.subject] ?? 0) + 1; }
  for (const id of active.ids) {
    const q = byId.get(id)!;
    const r = active.resp[id];
    let num = r?.num?.trim() ? Number(r.num) : null;
    if (cap && q.type === "NUMERICAL" && num !== null) {
      numAnswered[q.subject] = (numAnswered[q.subject] ?? 0) + 1;
      if (numAnswered[q.subject] > cap) num = null; // only the first `cap` answered numericals are evaluated
    }
    const res = marksFor(
      { type: q.type, numericalAnswer: q.answer ?? null, numericalTolerance: q.tolerance ?? 0.01, options: (q.options ?? []).map((o, i) => ({ id: String(i), isCorrect: !!o.correct })) },
      { selectedOptionId: r?.opt !== null && r?.opt !== undefined ? String(r.opt) : null, numericalResponse: num !== null && !Number.isNaN(num) ? num : null },
      SCHEME,
    );
    const s = (rec.perSubject[q.subject] ??= { score: 0, max: 0, correct: 0, incorrect: 0, unattempted: 0 });
    rec.score += res.marks; s.score += res.marks;
    if (!res.attempted) { rec.unattempted++; s.unattempted++; rec.answers[id] = null; }
    else if (res.isCorrect) { rec.correct++; s.correct++; rec.answers[id] = true; }
    else { rec.incorrect++; s.incorrect++; rec.answers[id] = false; }
  }
  for (const [subj, s] of Object.entries(rec.perSubject)) {
    const counted = active.ids.filter((id) => { const q = byId.get(id)!; return q.subject === subj && q.type !== "NUMERICAL"; }).length + (cap ? Math.min(cap, numCount[subj] ?? 0) : (numCount[subj] ?? 0));
    s.max = counted * 4; rec.max += s.max;
    if (cap) s.unattempted = Math.max(0, counted - s.correct - s.incorrect);
  }
  if (cap) rec.unattempted = Object.values(rec.perSubject).reduce((a, s) => a + s.unattempted, 0);
  return rec;
}

/** What the marksheet needs to know about each question. */
export type QMeta = Pick<SiteQuestion, "id" | "subject" | "chapterName" | "chapterSlug" | "topicName" | "type" | "difficulty">;
export const toMeta = (q: SiteQuestion): QMeta => ({ id: q.id, subject: q.subject, chapterName: q.chapterName, chapterSlug: q.chapterSlug, topicName: q.topicName, type: q.type, difficulty: q.difficulty });

export function toReport(rec: TestRec, metaById: Map<string, QMeta>, candidate: ReportInput["candidate"]): ReportInput {
  const ids = Object.keys(rec.answers).filter((id) => metaById.has(id));
  // "Attempt any 5" papers: extra blank numericals are not evaluated, so they are not lost marks.
  const drop = new Set<string>();
  for (const [subj, s] of Object.entries(rec.perSubject)) {
    const mine = ids.filter((id) => metaById.get(id)!.subject === subj);
    let excess = mine.length - s.max / 4;
    for (const id of [...mine].reverse()) if (excess > 0 && rec.answers[id] === null && metaById.get(id)!.type === "NUMERICAL") { drop.add(id); excess--; }
  }
  const timed = Object.keys(rec.qTime ?? {}).length > 0;
  return {
    id: rec.id, title: rec.title, takenAt: rec.t, durationSec: rec.durationSec, usedSec: rec.usedSec, candidate,
    score: rec.score, max: rec.max, correct: rec.correct, incorrect: rec.incorrect, unattempted: rec.unattempted, perSubject: rec.perSubject,
    items: ids.map((id, i) => { const q = metaById.get(id)!; return { n: i + 1, subject: q.subject, chapter: q.chapterName, topic: q.topicName, numerical: q.type === "NUMERICAL", difficulty: q.difficulty, ok: rec.answers[id], sec: timed ? rec.qTime?.[id] ?? 0 : null }; }).filter((_, i) => !drop.has(ids[i])),
  };
}
