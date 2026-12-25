import "server-only";
import { db } from "./db";

/** A question in the same shape the editor saves, so any version can be put back. */
export async function questionAsForm(id: string) {
  const q = await db.question.findUnique({ where: { id }, include: { options: { orderBy: { order: "asc" } }, chapter: { select: { slug: true } }, topic: { select: { slug: true } } } });
  if (!q) return null;
  return {
    id: q.id, source: q.source, type: q.type, matchLists: q.matchLists, chapterSlug: q.chapter.slug, topicSlug: q.topic?.slug ?? null, level: q.level, difficulty: q.difficulty, statement: q.statement,
    options: q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect, explanation: o.explanation })), numericalAnswer: q.numericalAnswer, numericalTolerance: q.numericalTolerance,
    solution: q.solution, conceptTested: q.conceptTested, formulaUsed: q.formulaUsed, whyFormula: q.whyFormula, altMethod: q.altMethod, commonMistakes: q.commonMistakes, approxTimeSec: q.approxTimeSec,
    pyqYear: q.pyqYear, pyqSession: q.pyqSession, pyqShift: q.pyqShift, pyqDate: q.pyqDate ? new Date(q.pyqDate.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10) : null, sourceAttribution: q.sourceAttribution,
  };
}

/** Keeps the question as it is now before it is changed. */
export async function keepVersion(id: string, editedBy: string) {
  const [data, q] = await Promise.all([questionAsForm(id), db.question.findUnique({ where: { id }, select: { version: true } })]);
  if (!data || !q) return;
  await db.$transaction([
    db.questionVersion.create({ data: { questionId: id, version: q.version, data: data as object, editedBy } }),
    db.question.update({ where: { id }, data: { version: { increment: 1 } } }),
  ]);
}
