import "server-only";
import { db } from "./db";
import { PREREQUISITES } from "@content/prerequisites";
import { gauge, type Mastery, type Try } from "./mastery";

export const COUNTED = ["GYM", "PYQ", "REVISION", "MOCK", "CHALLENGE"] as const;

export type TopicMastery = { id: string; slug: string; name: string; chapter: string; chapterName: string; subject: string; planWeight: number; mastery: Mastery; wrongRecently: number; openMistakes: number; lastTry: Date | null; revisedCount: number; lastRevisedAt: Date | null; notesDone: boolean };

/** Every topic with the mastery level its answers support. `only` narrows it to some questions, such as JEE Advanced ones. */
export async function masteryFor(userId: string, only?: (q: { level: number | null; type: string; exam: string | null }) => boolean): Promise<TopicMastery[]> {
  const [topics, attempts, progress, mistakes] = await Promise.all([
    db.topic.findMany({ where: { publishStatus: "PUBLISHED", chapter: { publishStatus: "PUBLISHED" } }, orderBy: [{ chapter: { subject: { order: "asc" } } }, { chapter: { order: "asc" } }, { order: "asc" }], select: { id: true, slug: true, name: true, chapter: { select: { slug: true, name: true, planWeight: true, subject: { select: { slug: true } } } } } }),
    db.attempt.findMany({ where: { userId, question: { topicId: { not: null } } }, orderBy: { createdAt: "desc" }, select: { questionId: true, isCorrect: true, timeTakenSec: true, createdAt: true, question: { select: { topicId: true, level: true, type: true, exam: true, difficulty: true, approxTimeSec: true } } } }),
    db.topicProgress.findMany({ where: { userId } }),
    db.mistakeEntry.findMany({ where: { userId, resolved: false }, select: { question: { select: { topicId: true } } } }),
  ]);
  const tries = new Map<string, (Try & { at: Date })[]>();
  for (const a of attempts) {
    if (only && !only(a.question)) continue;
    const t = a.question.topicId!;
    if (!tries.has(t)) tries.set(t, []);
    tries.get(t)!.push({ questionId: a.questionId, ok: a.isCorrect, sec: a.timeTakenSec, target: a.question.approxTimeSec, level: a.question.level ?? (a.question.difficulty === "HARD" ? 5 : 4), at: a.createdAt });
  }
  const prog = new Map(progress.map((p) => [p.topicId, p]));
  const open: Record<string, number> = {};
  for (const m of mistakes) if (m.question.topicId) open[m.question.topicId] = (open[m.question.topicId] ?? 0) + 1;
  const month = Date.now() - 30 * 86400_000;
  return topics.map((t) => {
    const list = tries.get(t.id) ?? [], p = prog.get(t.id);
    return {
      id: t.id, slug: t.slug, name: t.name, chapter: t.chapter.slug, chapterName: t.chapter.name, subject: t.chapter.subject.slug, planWeight: t.chapter.planWeight,
      mastery: gauge(list, { notesDone: !!p?.notesCompletedAt, revised: p?.revisedCount ?? 0 }),
      wrongRecently: list.filter((x) => !x.ok && x.at.getTime() > month).length, openMistakes: open[t.id] ?? 0, lastTry: list[0]?.at ?? null,
      revisedCount: p?.revisedCount ?? 0, lastRevisedAt: p?.lastRevisedAt ?? null, notesDone: !!p?.notesCompletedAt,
    };
  });
}

/** Mastery of a chapter: the mean of its topics, counting untouched topics as zero. */
export function chapterScores(topics: TopicMastery[]) {
  const by = new Map<string, TopicMastery[]>();
  for (const t of topics) by.set(t.chapter, [...(by.get(t.chapter) ?? []), t]);
  return new Map([...by].map(([slug, list]) => [slug, { slug, name: list[0].chapterName, subject: list[0].subject, planWeight: list[0].planWeight, score: Math.round(list.reduce((a, t) => a + t.mastery.score, 0) / list.length), tried: list.reduce((a, t) => a + t.mastery.tries, 0), topics: list }]));
}

/** Chapters to look at first: direct prerequisites, then theirs, weakest named by the caller. */
export function prerequisitesOf(chapter: string) {
  const first = PREREQUISITES[chapter] ?? [];
  return [...new Set([...first, ...first.flatMap((c) => PREREQUISITES[c] ?? [])])].filter((c) => c !== chapter);
}

/** Topics that keep going wrong, worst first. This is where the learning path starts. */
export function recoveryList(topics: TopicMastery[]) {
  return topics.filter((t) => (t.wrongRecently >= 2 && t.mastery.score < 70) || t.openMistakes >= 2).sort((a, b) => b.openMistakes * 2 + b.wrongRecently - (a.openMistakes * 2 + a.wrongRecently) || b.planWeight - a.planWeight);
}

/** Good next topics when nothing is going wrong: started but not proficient, then new ones whose prerequisites are in place. */
export function nextTopics(topics: TopicMastery[], n = 4) {
  const chapters = chapterScores(topics);
  const ready = (c: string) => (PREREQUISITES[c] ?? []).every((p) => (chapters.get(p)?.score ?? 100) >= 25);
  const started = topics.filter((t) => t.mastery.tries > 0 && t.mastery.score < 70).sort((a, b) => b.planWeight - a.planWeight || a.mastery.score - b.mastery.score);
  const fresh = topics.filter((t) => t.mastery.tries === 0).sort((a, b) => Number(ready(b.chapter)) - Number(ready(a.chapter)) || b.planWeight - a.planWeight);
  return [...started, ...fresh].slice(0, n);
}

/** Topic revision is due again after 1, 3, 7, 15, 30 days (the first four come from the settings). */
export function topicRevisionDue(t: Pick<TopicMastery, "revisedCount" | "lastRevisedAt" | "notesDone">, days: number[]) {
  if (!t.lastRevisedAt) return null;
  const ladder = [...days, 30];
  return new Date(t.lastRevisedAt.getTime() + ladder[Math.min(Math.max(0, t.revisedCount - 1), ladder.length - 1)] * 86400_000);
}
