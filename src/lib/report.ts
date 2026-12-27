/**
 * Exam analysis behind the marksheet PDF. Fixed rules: it reads marks, chapters and time per question
 * and turns them into a preparation plan. Used by the static site, the student app and the admin dashboard.
 */
export type Candidate = { name: string; className?: string; school?: string; city?: string; state?: string; email?: string; phone?: string };
export type ReportItem = { n: number; subject: string; chapter: string; topic: string; numerical: boolean; difficulty: string; ok: boolean | null; sec: number | null };
export type ReportInput = {
  id: string; title: string; takenAt: number; durationSec: number; usedSec: number; candidate: Candidate;
  score: number; max: number; correct: number; incorrect: number; unattempted: number;
  perSubject: Record<string, { score: number; max: number; correct: number; incorrect: number; unattempted: number }>;
  items: ReportItem[];
};
export type ChapterRow = { subject: string; chapter: string; total: number; correct: number; incorrect: number; skipped: number; marks: number; lost: number; sec: number; topics: string[]; diagnosis: string };
/** Aptitude is only in results of a B.Arch paper that is no longer offered. */
export const SUBJECT_ORDER = ["physics", "chemistry", "mathematics", "aptitude"];
export const SUBJECT_NAME: Record<string, string> = { physics: "Physics", chemistry: "Chemistry", mathematics: "Mathematics", aptitude: "Aptitude" };

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
export const mins = (s: number) => (s < 60 ? `${Math.round(s)}s` : `${Math.floor(s / 60)}m${Math.round(s % 60) ? ` ${Math.round(s % 60)}s` : ""}`);

/** Bands describe this paper's raw marks only; they are not a percentile or rank. */
export function band(score: number, max: number) {
  const p = pct(score, max);
  return p >= 85 ? { label: "Outstanding", note: "Hold this level under time pressure and protect accuracy." }
    : p >= 70 ? { label: "Excellent", note: "Close the last few chapter gaps to move up." }
    : p >= 55 ? { label: "Very Good", note: "Strong base. Convert wrong answers into skips or marks." }
    : p >= 40 ? { label: "Good", note: "Concepts are forming. Focus on the priority chapters." }
    : p >= 25 ? { label: "Developing", note: "Rebuild the core chapters, then practise with a timer." }
    : { label: "Needs Foundation", note: "Start from notes and level 1-2 questions, chapter by chapter." };
}

export function analyse(r: ReportInput) {
  const attempted = r.correct + r.incorrect;
  const timed = r.items.some((i) => i.sec);
  const secs = (f: (i: ReportItem) => boolean) => r.items.filter(f).map((i) => i.sec ?? 0);
  const map = new Map<string, ChapterRow>();
  for (const i of r.items) {
    const k = `${i.subject}|${i.chapter}`;
    const c = map.get(k) ?? { subject: i.subject, chapter: i.chapter, total: 0, correct: 0, incorrect: 0, skipped: 0, marks: 0, lost: 0, sec: 0, topics: [], diagnosis: "" };
    c.total++; c.sec += i.sec ?? 0;
    if (i.ok === true) { c.correct++; c.marks += 4; }
    else if (i.ok === false) { c.incorrect++; c.marks -= 1; c.lost += 5; }
    else { c.skipped++; c.lost += 4; }
    if (i.ok !== true && !c.topics.includes(i.topic)) c.topics.push(i.topic);
    map.set(k, c);
  }
  const chapters = [...map.values()];
  for (const c of chapters) {
    const wrong = r.items.filter((i) => i.subject === c.subject && i.chapter === c.chapter && i.ok === false);
    const fast = wrong.filter((i) => i.sec !== null && i.sec > 0 && i.sec < 45).length;
    const slow = wrong.filter((i) => (i.sec ?? 0) > 180).length;
    c.diagnosis = c.lost === 0 ? "Secure"
      : slow ? "Concept gap: long effort, wrong result"
      : fast ? "Rushed or guessed"
      : c.incorrect ? "Wrong method or slip"
      : "Left blank";
  }
  const order = (s: string) => SUBJECT_ORDER.indexOf(s);
  const table = [...chapters].sort((a, b) => order(a.subject) - order(b.subject) || a.chapter.localeCompare(b.chapter));
  const priority = chapters.filter((c) => c.lost > 0).sort((a, b) => b.lost - a.lost || b.incorrect - a.incorrect || b.sec - a.sec);
  const strong = chapters.filter((c) => c.lost === 0).sort((a, b) => b.marks - a.marks);
  const split = (f: (i: ReportItem) => boolean) => { const x = r.items.filter(f); const ok = x.filter((i) => i.ok === true).length, bad = x.filter((i) => i.ok === false).length; return { total: x.length, correct: ok, incorrect: bad, skipped: x.length - ok - bad, marks: ok * 4 - bad, accuracy: pct(ok, ok + bad) }; };
  const subjects = SUBJECT_ORDER.filter((s) => r.perSubject[s]).map((s) => {
    const v = r.perSubject[s];
    return { slug: s, name: SUBJECT_NAME[s], ...v, accuracy: pct(v.correct, v.correct + v.incorrect), sec: secs((i) => i.subject === s).reduce((a, b) => a + b, 0) };
  });
  return {
    attempted, timed, accuracy: pct(r.correct, attempted), attemptRate: pct(attempted, r.max / 4), band: band(r.score, r.max),
    avgCorrect: avg(secs((i) => i.ok === true)), avgWrong: avg(secs((i) => i.ok === false)), wastedSec: secs((i) => i.ok === false).reduce((a, b) => a + b, 0),
    subjects, table, priority, strong,
    sectionA: split((i) => !i.numerical), sectionB: split((i) => i.numerical),
    easy: split((i) => i.difficulty === "EASY"), medium: split((i) => i.difficulty === "MEDIUM"), hard: split((i) => i.difficulty === "HARD"),
  };
}
export type Analysis = ReturnType<typeof analyse>;

/** What to do for one chapter, from how its marks were lost. */
export function chapterAction(c: ChapterRow) {
  const t = c.topics.slice(0, 2).join(" and ");
  if (c.diagnosis.startsWith("Concept")) return `Re-read the notes on ${t}, write the key formulas with their conditions, then solve Gym levels 2-4 without a timer.`;
  if (c.diagnosis.startsWith("Rushed")) return `You answered too quickly in ${t}. Write one line of working before marking, then do 10 questions at 90 seconds each.`;
  if (c.diagnosis.startsWith("Wrong")) return `Redo the wrong questions on ${t} from a blank page, name the exact step that failed, then solve Gym levels 3-4.`;
  return `Not attempted: ${t}. Learn the notes first, then Gym levels 1-3 so the next paper has sure marks here.`;
}

export function advice(r: ReportInput, a: Analysis): string[] {
  const out: string[] = [];
  if (r.incorrect) out.push(`Negative marking: ${r.incorrect} wrong answers took away ${r.incorrect} marks and missed ${r.incorrect * 4} more. Skip when two or more options still look possible.`);
  if (a.attempted >= 5 && a.accuracy < 75) out.push(`Accuracy is ${a.accuracy}%. Aim for 85% before raising the number of attempts; check units, signs and what the last line asks for.`);
  if (a.attemptRate < 70) out.push(`You attempted ${a.attemptRate}% of the paper. Use three rounds: direct questions first, lengthy ones second, doubtful ones last.`);
  if (a.timed && a.avgWrong > 90 && a.avgWrong > a.avgCorrect * 1.3) out.push(`Wrong answers took ${mins(a.avgWrong)} on average against ${mins(a.avgCorrect)} for correct ones. At 3 minutes with no clear path, mark for review and move on.`);
  const strong = [...a.subjects].sort((x, y) => y.score / y.max - x.score / x.max);
  if (strong.length > 1 && strong[0].score > strong[strong.length - 1].score) out.push(`${strong[0].name} is your strongest subject here and ${strong[strong.length - 1].name} the weakest. Give the weaker one your freshest study hour every day.`);
  if (a.sectionB.total && a.sectionB.accuracy < a.sectionA.accuracy - 15) out.push(`Numericals are weaker than MCQs (${a.sectionB.accuracy}% against ${a.sectionA.accuracy}%). Practise 10 integer-type questions daily with no options to lean on.`);
  if (!out.length) out.push("Balanced attempt. Keep the same rhythm and work on the hardest third of the paper.");
  return out;
}

/** Seven days until the next mock, built from the chapters that cost the most marks. */
export function weekPlan(a: Analysis) {
  const p = a.priority.map((c) => c.chapter);
  const pick = (i: number) => p[i] ?? a.strong[i % Math.max(1, a.strong.length)]?.chapter ?? "Formula sheet";
  return [
    ["Day 1", "Review this paper", "Solve every wrong and skipped question again without looking at the solution. Tag each mistake in the Mistake Notebook."],
    ["Day 2", pick(0), "Notes and formula conditions in the morning, 15 questions in the evening."],
    ["Day 3", pick(1), "Notes and formula conditions in the morning, 15 questions in the evening."],
    ["Day 4", pick(2), "Notes and formula conditions in the morning, 15 questions in the evening."],
    ["Day 5", `${pick(3)}; ${pick(4)}`, "30 mixed questions, timed at 2 minutes 24 seconds each."],
    ["Day 6", "Revision", "Formula sheet for all three subjects, flashcards due and the mistakes tagged on Day 1."],
    ["Day 7", "Next full mock", "Sit it at 9 AM or 3 PM, the actual shift timings, then compare the two marksheets."],
  ] as [string, string, string][];
}
