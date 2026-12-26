/** Pure sums behind the analytics page, kept apart from the database so they can be tested. */
export type Ans = { ok: boolean; sec: number; target: number; topic: string; topicSlug: string; chapter: string; chapterSlug: string; subject: string; level: number | null; difficulty: string; at: number };
export type MockAns = { marks: number; max: number; ok: boolean | null; sec: number; target: number; chapter: string; chapterSlug: string; subject: string; difficulty: string };

const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
function group<T>(list: T[], key: (t: T) => string) {
  const m = new Map<string, T[]>();
  for (const x of list) { const k = key(x); const g = m.get(k); if (g) g.push(x); else m.set(k, [x]); }
  return [...m.values()];
}

/** Marks missed in tests, by chapter: what a full score would have added, and how much came from negative marking. */
export function marksLost(list: MockAns[], n = 6) {
  return group(list, (x) => x.chapterSlug).map((g) => ({ chapter: g[0].chapter, slug: g[0].chapterSlug, subject: g[0].subject, lost: Math.round(g.reduce((a, x) => a + x.max - x.marks, 0)), negative: Math.round(g.reduce((a, x) => a + Math.max(0, -x.marks), 0)), skipped: g.filter((x) => x.ok === null).length, total: g.length })).filter((x) => x.lost > 0).sort((a, b) => b.lost - a.lost).slice(0, n);
}
/** Right most of the time, but slower than the question needs. */
export function accurateButSlow(list: Ans[], n = 6) {
  return group(list, (x) => x.topicSlug).flatMap((g) => {
    const right = g.filter((x) => x.ok && x.sec > 0 && x.target > 0), acc = g.filter((x) => x.ok).length / g.length, pace = median(right.map((x) => x.sec / x.target));
    return g.length >= 4 && acc >= 0.7 && right.length >= 3 && pace >= 1.3 ? [{ topic: g[0].topic, slug: g[0].topicSlug, accuracy: Math.round(acc * 100), pace: Math.round(pace * 10) / 10 }] : [];
  }).sort((a, b) => b.pace - a.pace).slice(0, n);
}
/** Minutes that went into wrong answers. */
export function timeSinks(list: Ans[], n = 6) {
  return group(list.filter((x) => !x.ok), (x) => x.topicSlug).map((g) => ({ topic: g[0].topic, slug: g[0].topicSlug, minutes: Math.round(g.reduce((a, x) => a + Math.min(x.sec, 1800), 0) / 60), wrong: g.length })).filter((x) => x.minutes >= 3).sort((a, b) => b.minutes - a.minutes).slice(0, n);
}
export function oftenSkipped(list: MockAns[], n = 6) {
  return group(list, (x) => x.chapterSlug).map((g) => ({ chapter: g[0].chapter, slug: g[0].chapterSlug, skipped: g.filter((x) => x.ok === null).length, total: g.length })).filter((x) => x.skipped >= 2 && x.skipped / x.total >= 0.4).sort((a, b) => b.skipped - a.skipped).slice(0, n);
}
/** How well the student chooses what to attempt. */
export function selection(list: MockAns[]) {
  const tried = list.filter((x) => x.ok !== null), wrong = tried.filter((x) => !x.ok), skipped = list.filter((x) => x.ok === null);
  return { tried: tried.length, skipped: skipped.length, wrong: wrong.length, rushedWrong: wrong.filter((x) => x.target > 0 && x.sec < x.target * 0.25).length, easySkipped: skipped.filter((x) => x.difficulty === "EASY").length, negative: Math.round(list.reduce((a, x) => a + Math.max(0, -x.marks), 0)) };
}
export function byDifficulty(list: Ans[]) {
  return [1, 2, 3, 4, 5].map((l) => { const g = list.filter((x) => x.level === l); return { level: `Level ${l}`, n: g.length, accuracy: g.length ? Math.round((g.filter((x) => x.ok).length / g.length) * 100) : 0 }; });
}
export function steadiness(pcts: number[]) {
  if (pcts.length < 2) return null;
  const m = mean(pcts), sd = Math.sqrt(pcts.reduce((a, x) => a + (x - m) ** 2, 0) / (pcts.length - 1));
  return { mean: Math.round(m), spread: Math.round(sd), word: sd <= 5 ? "steady" : sd <= 12 ? "fairly steady" : "changing a lot" };
}
/** two-sided 80% t values for 1, 2, 3 … degrees of freedom */
const T80 = [3.08, 1.89, 1.64, 1.53, 1.48, 1.44, 1.42, 1.4, 1.38];
/**
 * A range for the next full paper on this site, out of 300, from the student's last full papers. It is not a rank or a
 * percentile, and it says nothing about papers of a different difficulty.
 */
export function estimate(papers: { score: number; max: number }[]) {
  const p = papers.slice(-6).map((x) => (x.score / x.max) * 300), n = p.length;
  if (n < 3) return null;
  const m = mean(p), sd = Math.max(8, Math.sqrt(p.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1)));
  const half = T80[Math.min(n - 2, T80.length - 1)] * sd * Math.sqrt(1 + 1 / n);
  return { mid: Math.round(m), low: Math.max(-75, Math.round(m - half)), high: Math.min(300, Math.round(m + half)), papers: n };
}
/** The last `weeks` weeks as columns of seven days, Monday first. */
export function calendar(days: Record<string, number>, today: string, weeks = 12) {
  const end = new Date(`${today}T00:00:00Z`), back = (end.getUTCDay() + 6) % 7, from = end.getTime() - (back + (weeks - 1) * 7) * 86400_000;
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => { const day = new Date(from + (w * 7 + d) * 86400_000).toISOString().slice(0, 10); return day > today ? null : { day, n: days[day] ?? 0 }; }));
}
/** Accuracy at each pace: how long an answer took against the usual time for that question. */
export function paceAccuracy(list: { ok: boolean; sec: number; target: number }[]) {
  const timed = list.filter((x) => x.sec > 0 && x.target > 0);
  return ([["Under half the time", 0, 0.5], ["Up to the usual time", 0.5, 1], ["Up to 1.5 times", 1, 1.5], ["Longer", 1.5, Infinity]] as const).map(([pace, lo, hi]) => { const g = timed.filter((x) => x.sec / x.target > lo && x.sec / x.target <= hi); return { pace, n: g.length, accuracy: g.length ? Math.round((g.filter((x) => x.ok).length / g.length) * 100) : 0 }; });
}
/** Of the questions first answered wrong and tried again at least a day later, how many came right on that next try. Oldest first. */
export function revisionEffect(list: { q: string; ok: boolean; at: number }[]) {
  const by = group(list, (x) => x.q).filter((g) => !g[0].ok);
  const again = by.flatMap((g) => g.find((x) => x.at - g[0].at >= 86400_000) ?? []);
  return { wrong: by.length, retried: again.length, fixed: again.filter((x) => x.ok).length };
}
