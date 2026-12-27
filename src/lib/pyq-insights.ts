import "server-only";
import { db } from "./db";

/** Counts over the past questions in the bank. Null while there are none; nothing here is estimated. */
export async function pyqInsights(userId: string) {
  const qs = await db.question.findMany({ where: { source: "PYQ", publishStatus: "PUBLISHED", reserved: false }, select: { id: true, pyqYear: true, difficulty: true, type: true, exam: true, conceptTested: true, topic: { select: { slug: true, name: true } }, subject: { select: { slug: true } } } });
  if (!qs.length) return null;
  const mine = await db.attempt.findMany({ where: { userId, questionId: { in: qs.map((q) => q.id) } }, orderBy: { createdAt: "desc" }, distinct: ["questionId"], select: { questionId: true, isCorrect: true } });
  const last = new Map(mine.map((a) => [a.questionId, a.isCorrect]));
  const count = <T extends string>(key: (q: (typeof qs)[number]) => T | null) => { const m = new Map<T, { n: number; tried: number; right: number }>(); for (const q of qs) { const k = key(q); if (k === null) continue; const r = m.get(k) ?? { n: 0, tried: 0, right: 0 }; r.n++; if (last.has(q.id)) { r.tried++; if (last.get(q.id)) r.right++; } m.set(k, r); } return [...m].map(([k, v]) => ({ key: k, ...v })).sort((a, b) => b.n - a.n); };
  const names = new Map(qs.flatMap((q) => (q.topic ? [[q.topic.slug, q.topic.name] as const] : [])));
  return { total: qs.length, tried: mine.length, right: mine.filter((m) => m.isCorrect).length, years: count((q) => (q.pyqYear ? String(q.pyqYear) : null)).sort((a, b) => b.key.localeCompare(a.key)), topics: count((q) => q.topic?.slug ?? null).slice(0, 12).map((t) => ({ ...t, name: names.get(t.key)! })), types: count((q) => q.type), difficulty: count((q) => q.difficulty), subjects: count((q) => q.subject.slug) };
}
