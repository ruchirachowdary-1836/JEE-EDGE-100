/** XP is worked out from saved activity, never stored as a counter, so it cannot drift or be claimed twice. */
export const XP = { question: 10, tried: 2, notes: 20, revision: 10, mastered: 5, focusMinute: 1, mock: 50, challenge: 5 } as const;
/** revisions of one topic beyond this earn nothing more */
export const MAX_REVISIONS = 5;

export type Activity = { solved: number; triedOnly: number; notesDone: number; revisions: number; mastered: number; focusMinutes: number; mocks: number; challenges: number };

export function xpTotal(a: Activity) {
  return a.solved * XP.question + a.triedOnly * XP.tried + a.notesDone * XP.notes + a.revisions * XP.revision + a.mastered * XP.mastered + a.focusMinutes * XP.focusMinute + a.mocks * XP.mock + a.challenges * XP.challenge;
}

/** Level n starts at 50·n·(n−1) XP: 0, 100, 300, 600, 1000 … */
export function levelFor(xp: number) {
  const level = Math.floor((1 + Math.sqrt(1 + (4 * xp) / 50)) / 2);
  const from = 50 * level * (level - 1), to = 50 * level * (level + 1);
  return { level, into: xp - from, need: to - from, pct: Math.floor(((xp - from) / (to - from)) * 100) };
}

export type Facts = Activity & { longestStreak: number; focusSessions: number; chaptersDone: number; bySubject: Record<string, number>; arenaBest: number; hardSolved: number };
export const ACHIEVEMENTS: { key: string; title: string; text: string; value: (f: Facts) => number; goal: number }[] = [
  { key: "first-answer", title: "First step", text: "Solve your first question", value: (f) => f.solved, goal: 1 },
  { key: "solver-50", title: "Problem solver", text: "Solve 50 different questions", value: (f) => f.solved, goal: 50 },
  { key: "solver-250", title: "Question crusher", text: "Solve 250 different questions", value: (f) => f.solved, goal: 250 },
  { key: "streak-3", title: "Warming up", text: "Study 3 days in a row", value: (f) => f.longestStreak, goal: 3 },
  { key: "streak-7", title: "Full week", text: "Study 7 days in a row", value: (f) => f.longestStreak, goal: 7 },
  { key: "focus-1", title: "Locked in", text: "Finish a focus session", value: (f) => f.focusSessions, goal: 1 },
  { key: "focus-10h", title: "Deep worker", text: "Focus for 10 hours in total", value: (f) => Math.floor(f.focusMinutes / 60), goal: 10 },
  { key: "cards-25", title: "Sharp memory", text: "Master 25 flashcards", value: (f) => f.mastered, goal: 25 },
  { key: "chapter-1", title: "Chapter closed", text: "Finish every topic's notes in a chapter", value: (f) => f.chaptersDone, goal: 1 },
  { key: "mock-1", title: "Exam ready", text: "Submit your first mock test", value: (f) => f.mocks, goal: 1 },
  { key: "mock-10", title: "Match fit", text: "Submit 10 mock tests", value: (f) => f.mocks, goal: 10 },
  { key: "physics-100", title: "Physics 100", text: "Solve 100 Physics questions", value: (f) => f.bySubject.physics ?? 0, goal: 100 },
  { key: "chemistry-100", title: "Chemistry 100", text: "Solve 100 Chemistry questions", value: (f) => f.bySubject.chemistry ?? 0, goal: 100 },
  { key: "mathematics-100", title: "Mathematics 100", text: "Solve 100 Mathematics questions", value: (f) => f.bySubject.mathematics ?? 0, goal: 100 },
  { key: "hard-25", title: "Hard hitter", text: "Solve 25 questions at level 4 or 5", value: (f) => f.hardSolved, goal: 25 },
  { key: "arena-10", title: "Formula master", text: "Get all 10 right in the Formula Arena", value: (f) => f.arenaBest, goal: 10 },
  { key: "challenge-25", title: "Challenger", text: "Solve 25 challenge questions", value: (f) => f.challenges, goal: 25 },
];
