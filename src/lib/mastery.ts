/** Mastery from answers alone. Reading notes or spending time never raises a level by itself. */
export type Level = "NOT_STARTED" | "LEARNING" | "DEVELOPING" | "PROFICIENT" | "ADVANCED" | "MASTERED";
export const LEVELS: { key: Level; label: string; rule: string; color: string }[] = [
  { key: "NOT_STARTED", label: "Not Started", rule: "No answers and no finished notes yet.", color: "#94a3b8" },
  { key: "LEARNING", label: "Learning", rule: "Notes finished, or fewer than 4 different questions tried, or a score below 40.", color: "#38bdf8" },
  { key: "DEVELOPING", label: "Developing", rule: "A score of 40 or more over at least 4 questions.", color: "#8b5cf6" },
  { key: "PROFICIENT", label: "Proficient", rule: "A score of 65 or more over at least 6 questions.", color: "#2b8cff" },
  { key: "ADVANCED", label: "Advanced", rule: "A score of 75 or more over at least 8 questions, 2 of them solved at level 4 or 5.", color: "#f59e0b" },
  { key: "MASTERED", label: "Mastered", rule: "A score of 85 or more over at least 10 questions, 3 solved at level 4 or 5, and one revision on a later day.", color: "#10b981" },
];
export const LEVEL_LABEL = Object.fromEntries(LEVELS.map((l) => [l.key, l.label])) as Record<Level, string>;

export type Try = { questionId: string; ok: boolean; sec: number; target: number; level: number };
export type Mastery = { level: Level; score: number; tries: number; questions: number; accuracy: number; pace: number | null };

/**
 * Score, 0 to 100: the share right among the last 20 answers, where recent and harder answers weigh more, pulled
 * toward zero until there are enough of them. `tries` must be newest first. Answering one question again and again
 * counts once, by its latest answer.
 */
export function gauge(tries: Try[], extra: { notesDone: boolean; revised: number }): Mastery {
  const seen = new Set<string>();
  const latest = tries.filter((t) => !seen.has(t.questionId) && seen.add(t.questionId));
  const list = latest.slice(0, 20);
  const accuracy = tries.length ? Math.round((tries.filter((t) => t.ok).length / tries.length) * 100) : 0;
  let got = 0, all = 0;
  list.forEach((t, i) => { const w = 0.93 ** i * (0.8 + t.level * 0.1); all += w; if (t.ok) got += w; });
  const raw = all ? got / all : 0;
  const score = Math.round(raw * (list.length / (list.length + 1)) * 100 * (list.length >= 10 ? (list.length + 1) / list.length : 1));
  const timed = list.filter((t) => t.ok && t.sec > 0 && t.target > 0).map((t) => t.sec / t.target).sort((a, b) => a - b);
  const pace = timed.length >= 3 ? Math.round(timed[Math.floor(timed.length / 2)] * 100) / 100 : null;
  const n = latest.length, hard = latest.filter((t) => t.ok && t.level >= 4).length;
  const level: Level = n === 0 ? (extra.notesDone ? "LEARNING" : "NOT_STARTED")
    : score >= 85 && n >= 10 && hard >= 3 && extra.revised >= 1 ? "MASTERED"
    : score >= 75 && n >= 8 && hard >= 2 ? "ADVANCED"
    : score >= 65 && n >= 6 ? "PROFICIENT"
    : score >= 40 && n >= 4 ? "DEVELOPING" : "LEARNING";
  return { level, score, tries: tries.length, questions: n, accuracy, pace };
}

/** The level of the next question: up after two right in a row, down after a wrong one. */
export function nextLevel(recent: { ok: boolean; level: number }[], score: number) {
  const start = score >= 75 ? 4 : score >= 55 ? 3 : score >= 30 ? 2 : 1;
  const [a, b] = recent;
  if (!a) return start;
  if (!a.ok) return Math.max(1, a.level - 1);
  return Math.min(5, b?.ok && b.level >= a.level ? a.level + 1 : a.level);
}
