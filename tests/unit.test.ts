import { readdirSync, readFileSync } from "node:fs";
import { allSlots, pickRested, startBlock, slotOf, slotsFor } from "../src/lib/timetable-plan";
import { test } from "node:test";
import assert from "node:assert/strict";
import { freeBlanks, marksFor, isNumericalCorrect, pastCap } from "../src/lib/scoring";
import { schedule, nextMistakeReview } from "../src/lib/srs";
import { generatePlan, type PlanChapter } from "../src/lib/plan";
import { levelStatus, unlockedLevel, isMastered, stageFor } from "../src/lib/progress";
import { hit, blocked } from "../src/lib/rate-limit";
import { DEFAULT_SETTINGS } from "../src/lib/config";
import { advance, finished, partial, pause, remainingMs, start, type TimerCore } from "../src/lib/focus";
import { levelFor, xpTotal } from "../src/lib/xp";
import { noteCards } from "../src/lib/note-cards";
import { splitSteps } from "../src/lib/steps";
import { sniff } from "../src/lib/materials";
import { safeNext } from "../src/lib/utils";
import { zipSync, strToU8 } from "fflate";
import { gauge, nextLevel, type Try } from "../src/lib/mastery";
import { blockers, duplicates, mathProblem } from "../src/lib/question-checks";
import { parseCsv, parseXlsx, rowsToQuestions } from "../src/lib/sheet";
import { postProblem } from "../src/lib/community-rules";
import { rankList } from "../src/lib/scoring";
import { batchOf, rollText } from "../src/lib/roll";
import { estimate as rankCard, marksFor2026, rankOf } from "../src/lib/percentile";
import { isNewWarning } from "../src/lib/proctor";
import { arenaScore } from "../src/lib/arena";
import { estimate, marksLost } from "../src/lib/insights";
import { area, parseFunction, roots, slope } from "../src/lib/expression";
import { cards as docCards, quiz as docQuiz } from "../src/lib/smart-notes";
import { pickSeeded } from "../src/lib/pick";

const scheme = { correct: 4, incorrectMcq: -1, incorrectNumerical: -1, unattempted: 0 };
const mcq = { type: "MCQ" as const, numericalAnswer: null, numericalTolerance: 0, options: [{ id: "a", isCorrect: false }, { id: "b", isCorrect: true }] };
const num = { type: "NUMERICAL" as const, numericalAnswer: 12.5, numericalTolerance: 0.01, options: [] };

test("marking: MCQ correct +4, wrong -1, blank 0", () => {
  assert.deepEqual(marksFor(mcq, { selectedOptionId: "b", numericalResponse: null }, scheme), { attempted: true, isCorrect: true, marks: 4 });
  assert.deepEqual(marksFor(mcq, { selectedOptionId: "a", numericalResponse: null }, scheme), { attempted: true, isCorrect: false, marks: -1 });
  assert.deepEqual(marksFor(mcq, { selectedOptionId: null, numericalResponse: null }, scheme), { attempted: false, isCorrect: null, marks: 0 });
});

test("marking: an option id from another question scores as wrong", () => {
  assert.equal(marksFor(mcq, { selectedOptionId: "zzz", numericalResponse: null }, scheme).marks, -1);
});

test("marking: numerical uses tolerance and negative marking from the scheme", () => {
  assert.equal(marksFor(num, { selectedOptionId: null, numericalResponse: 12.5 }, scheme).marks, 4);
  assert.equal(marksFor(num, { selectedOptionId: null, numericalResponse: 12.509 }, scheme).marks, 4);
  assert.equal(marksFor(num, { selectedOptionId: null, numericalResponse: 12.6 }, scheme).marks, -1);
  assert.equal(marksFor(num, { selectedOptionId: null, numericalResponse: null }, scheme).marks, 0);
  assert.equal(marksFor(num, { selectedOptionId: null, numericalResponse: Number.NaN }, scheme).marks, 0);
  assert.equal(marksFor(num, { selectedOptionId: null, numericalResponse: 13 }, { ...scheme, incorrectNumerical: 0 }).marks, 0);
  assert.equal(isNumericalCorrect(3, 3, 0), true);
});

test("marking: dropped questions, second accepted answers and \"any 5\" sections", () => {
  assert.equal(marksFor({ ...mcq, bonus: true }, { selectedOptionId: null, numericalResponse: null }, scheme).marks, 4);
  assert.equal(marksFor({ ...num, bonus: true }, { selectedOptionId: null, numericalResponse: null }, scheme).marks, 0);
  assert.equal(marksFor({ ...num, bonus: true }, { selectedOptionId: null, numericalResponse: 7 }, scheme).marks, 4);
  assert.equal(marksFor({ ...num, altAnswers: [60] }, { selectedOptionId: null, numericalResponse: 60 }, scheme).marks, 4);
  const ten = Array.from({ length: 10 }, (_, i) => ({ id: `n${i}`, section: "physics", numerical: true }));
  assert.deepEqual([...pastCap(ten.map((t, i) => ({ ...t, answered: i > 2 })), 5)], ["n8", "n9"]);
  assert.equal(pastCap(ten.map((t) => ({ ...t, answered: true }))).size, 0);
  assert.equal(freeBlanks(ten.map((t, i) => ({ ...t, ok: i < 2 ? true : null })), 5).size, 5);
  assert.equal(freeBlanks(ten.map((t, i) => ({ ...t, ok: i < 5 ? false : null })), 5).size, 5);
});

test("a test with a closing time is taken once, and opens again for practice 24 hours after it closes", () => {
  const m = { opensAt: new Date("2027-01-03T10:00:00Z"), closesAt: new Date("2027-01-03T14:00:00Z") }, at = (t: string) => new Date(t);
  assert.ok(startBlock(m, false, at("2027-01-03T09:59:00Z")));
  assert.equal(startBlock(m, false, at("2027-01-03T11:00:00Z")), null);
  assert.ok(startBlock(m, true, at("2027-01-03T11:00:00Z")));
  assert.ok(startBlock(m, false, at("2027-01-04T13:59:00Z")));
  assert.equal(startBlock(m, true, at("2027-01-04T14:00:00Z")), null);
  assert.equal(startBlock({ opensAt: null, closesAt: null }, true), null);
});

test("percentile card: follows the 2026 table, never falls as marks rise, and shows only for full JEE Main papers", () => {
  const per = { physics: { max: 100 }, chemistry: { max: 100 }, mathematics: { max: 100 } }, card = (score: number) => rankCard({ score, max: 300, perSubject: per })!;
  assert.equal(card(150).percentile, "98.01"); assert.equal(card(300).percentile, "100"); assert.equal(card(300).rank, "1");
  assert.equal(rankOf(99), 15385);
  let last = 0; for (let s = 10; s <= 300; s++) { const p = Number(card(s).percentile); assert.ok(p >= last); last = p; }
  const need = marksFor2026(93.4123549); assert.ok(need > 100 && need < 115);
  assert.equal(card(need).cutoffs[0].cleared, true); assert.equal(card(need - 1).cutoffs[0].short, 1);
  assert.ok(card(-20).low && card(-20).percentile.startsWith("Below"));
  assert.equal(rankCard({ score: 50, max: 60, perSubject: per }), null); assert.equal(rankCard({ score: 50, max: 300, perSubject: { physics: { max: 300 } } }), null);
});

test("marking: full 75-question paper maxes at 300", () => {
  const total = Array.from({ length: 75 }).reduce<number>((s) => s + marksFor(mcq, { selectedOptionId: "b", numericalResponse: null }, scheme).marks, 0);
  assert.equal(total, 300);
});

const rules = DEFAULT_SETTINGS.srs;
const fresh = { ease: 2.5, intervalDays: 0, repetitions: 0, lapses: 0 };
const now = new Date("2026-11-18T00:00:00Z");
const days = (d: Date) => Math.round((d.getTime() - now.getTime()) / 86400_000);

test("SRS: Good gives 1 day, then 3 days, then interval × ease", () => {
  const a = schedule(fresh, 2, rules, now);
  assert.equal(a.intervalDays, 1); assert.equal(days(a.dueAt), 1);
  const b = schedule(a, 2, rules, now);
  assert.equal(b.intervalDays, 3); assert.equal(days(b.dueAt), 3);
  const c = schedule(b, 2, rules, now);
  assert.equal(c.intervalDays, Math.round(3 * 2.5));
});

test("SRS: Again resets repetitions, adds a lapse and returns in 10 minutes", () => {
  const a = schedule({ ease: 2.5, intervalDays: 20, repetitions: 5, lapses: 0 }, 0, rules, now);
  assert.equal(a.repetitions, 0); assert.equal(a.lapses, 1); assert.equal(a.ease, 2.3);
  assert.equal(a.dueAt.getTime() - now.getTime(), 10 * 60_000);
});

test("SRS: Easy on a new card skips ahead (4 days); Again on a new card is not a lapse", () => {
  const e = schedule(fresh, 3, rules, now);
  assert.equal(e.intervalDays, 4);
  assert.ok(e.intervalDays > schedule(fresh, 2, rules, now).intervalDays);
  const a = schedule(fresh, 0, rules, now);
  assert.equal(a.lapses, 0); assert.equal(a.ease, 2.5);
  // grade order is monotone for a mature card
  const mature = { ease: 2.5, intervalDays: 10, repetitions: 4, lapses: 0 };
  const iv = ([1, 2, 3] as const).map((g) => schedule(mature, g, rules, now).intervalDays);
  assert.ok(iv[0] < iv[1] && iv[1] < iv[2], iv.join(","));
});

test("SRS: ease never drops below 1.3 and interval never exceeds the cap", () => {
  let c = { ease: 1.6, intervalDays: 5, repetitions: 3, lapses: 0 };
  for (let i = 0; i < 5; i++) c = schedule(c, 1, rules, now);
  assert.equal(c.ease, 1.3);
  let g = { ...fresh };
  for (let i = 0; i < 30; i++) g = schedule(g, 3, rules, now);
  assert.equal(g.intervalDays, rules.maxIntervalDays);
});

test("mistake notebook: 1 → 3 → 7 → 15 days, then resolved; a wrong answer restarts", () => {
  const ladder = [1, 3, 7, 15];
  const first = nextMistakeReview(0, "correct", ladder, now);
  assert.equal(days(first.nextReviewAt!), 3);
  assert.equal(days(nextMistakeReview(1, "correct", ladder, now).nextReviewAt!), 7);
  assert.equal(days(nextMistakeReview(2, "correct", ladder, now).nextReviewAt!), 15);
  const done = nextMistakeReview(3, "correct", ladder, now);
  assert.equal(done.resolved, true); assert.equal(done.nextReviewAt, null);
  const wrong = nextMistakeReview(3, "wrong", ladder, now);
  assert.equal(wrong.reviewCount, 0); assert.equal(days(wrong.nextReviewAt!), 1);
});

const chapters: PlanChapter[] = Array.from({ length: 54 }, (_, i) => ({ id: `c${i}`, name: `Chapter ${i}`, subject: ["physics", "chemistry", "mathematics"][i % 3], planWeight: (i % 5) + 1 }));

for (const [d, h] of [[60, 6], [60, 2], [7, 8], [30, 3], [120, 12], [45, 2.5]] as const) {
  test(`plan ${d} days × ${h} h: no day exceeds the budget, every day has work, no mocks in the last 2 days`, () => {
    const plan = generatePlan({ days: d, dailyHours: h, chapters, completedChapterIds: [] });
    const budget = Math.round(h * 60);
    for (let day = 1; day <= d; day++) {
      const t = plan.filter((x) => x.day === day);
      assert.ok(t.length > 0, `day ${day} is empty`);
      const sum = t.reduce((s, x) => s + x.minutes, 0);
      assert.ok(sum <= budget, `day ${day}: ${sum} min > ${budget} min budget`);
      assert.ok(t.every((x) => x.minutes >= 0));
    }
    assert.ok(!plan.some((x) => x.kind === "MOCK" && x.day > d - 2), "mock in final two days");
    assert.ok(plan.some((x) => x.kind === "MOCK"), "plan has no mock at all");
  });
}

test("plan: 60 days splits into four 15-day phases and covers every pending chapter", () => {
  const plan = generatePlan({ days: 60, dailyHours: 6, chapters, completedChapterIds: ["c0", "c1"] });
  const phaseOfDay = (d: number) => plan.find((t) => t.day === d)!.phase;
  assert.deepEqual([phaseOfDay(1), phaseOfDay(15), phaseOfDay(16), phaseOfDay(30), phaseOfDay(31), phaseOfDay(45), phaseOfDay(46), phaseOfDay(60)], [1, 1, 2, 2, 3, 3, 4, 4]);
  const studied = new Set(plan.filter((t) => t.kind === "STUDY").map((t) => t.chapterId));
  assert.equal(studied.size, 52);
  assert.ok(!studied.has("c0"));
  assert.ok(plan.filter((t) => t.day % 7 === 0 && t.day < 59).every((t) => t.kind === "BUFFER" || t.kind === "REVISION"));
});

const gym = DEFAULT_SETTINGS.gym;
test("gym: level clears at 100% attempted with ≥70% accuracy over all attempts", () => {
  const ids = ["q1", "q2", "q3", "q4"];
  const okAll = ids.map((q) => ({ questionId: q, isCorrect: true }));
  assert.equal(levelStatus(1, ids, okAll, gym).cleared, true);
  assert.equal(levelStatus(1, ids, okAll.slice(0, 3), gym).cleared, false, "75% attempted must not clear");
  const withRetries = [...okAll, { questionId: "q1", isCorrect: false }, { questionId: "q2", isCorrect: false }];
  assert.equal(levelStatus(1, ids, withRetries, gym).accuracy, 67);
  assert.equal(levelStatus(1, ids, withRetries, gym).cleared, false);
});

test("gym: unlocks are sequential; empty levels are skipped; capped at 5", () => {
  const s = (level: number, cleared: boolean, empty = false) => ({ level, total: empty ? 0 : 4, attempted: 0, accuracy: 0, completion: 0, cleared, empty });
  assert.equal(unlockedLevel([s(1, false), s(2, true)]), 1);
  assert.equal(unlockedLevel([s(1, true), s(2, false)]), 2);
  assert.equal(unlockedLevel([s(1, true), s(2, true, true), s(3, false)]), 3);
  assert.equal(unlockedLevel([1, 2, 3, 4, 5].map((l) => s(l, true))), 5);
});

test("mastery needs notes, attempts, accuracy, level 4 and a revision", () => {
  const m = DEFAULT_SETTINGS.mastery;
  const base = { attempts: 10, accuracy: 85, clearedLevels: [1, 2, 3, 4], revisedCount: 1, notesDone: true };
  assert.equal(isMastered(base, m), true);
  assert.equal(isMastered({ ...base, revisedCount: 0 }, m), false);
  assert.equal(isMastered({ ...base, clearedLevels: [1, 2, 3] }, m), false);
  assert.equal(isMastered({ ...base, accuracy: 79 }, m), false);
  assert.equal(stageFor({ notesDone: true, attempts: 0, revisedCount: 0, mastered: false }), "STUDIED");
});

test("rate limiter blocks after the limit and resets after the window", () => {
  const t0 = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(hit("unit-k", 3, 1000, t0).allowed, true);
  assert.equal(hit("unit-k", 3, 1000, t0).allowed, false);
  assert.equal(hit("unit-k", 3, 1000, t0 + 1001).allowed, true);
  for (let i = 0; i < 3; i++) hit("unit-f", Infinity, 1000, t0);
  assert.equal(blocked("unit-f", 3, t0).blocked, true);
  assert.equal(blocked("unit-f", 4, t0).blocked, false);
  assert.equal(blocked("unit-f", 3, t0 + 1001).blocked, false);
});

test("JEE Advanced multiple-correct marking follows the published partial rule", async () => {
  const { multipleMarks, matchMarks } = await import("../src/lib/advanced");
  const four = ["A", "B", "C", "D"];
  assert.equal(multipleMarks(four, four).marks, 4);
  assert.equal(multipleMarks(["A", "B", "C"], four).marks, 3);
  assert.equal(multipleMarks(["A", "B"], ["A", "B", "C"]).marks, 2);
  assert.equal(multipleMarks(["A"], ["A", "B"]).marks, 1);
  assert.equal(multipleMarks(["A", "D"], ["A", "B"]).marks, -1);
  assert.equal(multipleMarks([], ["A"]).marks, 0);
  assert.equal(multipleMarks(["B"], ["B"]).fullyCorrect, true);
  assert.equal(multipleMarks(["A", "A"], ["A", "B"]).marks, 1, "duplicate ticks count once");
  assert.equal(matchMarks("x", "x").marks, 4);
  assert.equal(matchMarks("y", "x").marks, -1);
  assert.equal(matchMarks(null, "x").marks, 0);
});

const T0 = new Date("2026-12-26T06:00:00Z"), after = (sec: number) => new Date(T0.getTime() + sec * 1000);
const idleTimer: TimerCore = { mode: "FOCUS", status: "IDLE", durationSec: 1500, remainingSec: 1500, startedAt: null, sessionStartedAt: null, round: 0, focusMin: 25, shortMin: 5, longMin: 15, longEvery: 4 };

test("focus timer: time left comes from timestamps, through pause, resume and a closed browser", () => {
  const run = { ...idleTimer, ...start(idleTimer, T0) } as TimerCore;
  assert.equal(remainingMs(run, after(600)), 900_000);
  const held = { ...run, ...pause(run, after(600)) } as TimerCore;
  assert.equal(remainingMs(held, after(9999)), 900_000);
  const again = { ...held, ...start(held, after(2000)) } as TimerCore;
  assert.equal(finished(again, after(2899)), null);
  const end = finished(again, after(50_000))!;
  assert.equal(end.endedAt.getTime(), after(2900).getTime(), "it ended when the clock ran out, not when the page was reopened");
  assert.equal(end.spentSec, 1500);
  assert.equal(end.startedAt.getTime(), T0.getTime());
});
test("focus timer: short breaks, a long one after four sessions, skipping does not count", () => {
  let t = idleTimer;
  const seen: string[] = [];
  for (let i = 0; i < 8; i++) { t = { ...t, ...advance(t, true) } as TimerCore; seen.push(t.mode); }
  assert.deepEqual(seen, ["SHORT", "FOCUS", "SHORT", "FOCUS", "SHORT", "FOCUS", "LONG", "FOCUS"]);
  assert.equal(t.round, 0);
  assert.equal(advance(idleTimer, false).round, 0);
  const run = { ...idleTimer, ...start(idleTimer, T0) } as TimerCore;
  assert.equal(partial(run, after(30)), null);
  assert.equal(partial(run, after(300))!.spentSec, 300);
});
test("XP levels start at 0, 100, 300 and 600", () => {
  assert.deepEqual([0, 99, 100, 299, 300, 600].map((x) => levelFor(x).level), [1, 1, 2, 2, 3, 4]);
  assert.equal(levelFor(200).pct, 50);
  assert.equal(xpTotal({ solved: 2, triedOnly: 1, notesDone: 1, revisions: 1, mastered: 1, focusMinutes: 25, challenges: 0, mocks: 1 }), 20 + 2 + 20 + 10 + 5 + 25 + 50);
});
test("note cards: definitions, labelled formulas and misconceptions; ids survive edits elsewhere", () => {
  const sections = [
    { key: "definitions", body: "Intro\n- **Impulse** is force multiplied by time.\n- **Bare**" },
    { key: "formulas", body: "- Newton's second law: $F = ma$\n- $v = u + at$" },
    { key: "misconceptions", body: '- "Heavier bodies fall faster." In vacuum all bodies fall together.' },
  ];
  const cards = noteCards("nlm", sections);
  assert.deepEqual(cards.map((c) => [c.kind, c.front]), [["Definition", "Impulse"], ["Formula", "Newton's second law"], ["True or false", "True or false? “Heavier bodies fall faster.”"]]);
  sections[0].body = "- **New** term goes first here.\n" + sections[0].body;
  assert.ok(noteCards("nlm", sections).some((c) => c.key === cards[0].key));
});
test("solutions split into steps without cutting formulas", () => {
  assert.deepEqual(splitSteps("Start with energy conservation here. Then $a = 1. B$ follows from the second law. Done."), ["Start with energy conservation here.", "Then $a = 1. B$ follows from the second law.", "Done."]);
  assert.deepEqual(splitSteps("One\n\n1. a\n2. b"), ["One", "1. a", "2. b"]);
});
test("uploads are recognised by content; return addresses stay on this site", () => {
  assert.equal(sniff(Buffer.from("%PDF-1.7"))?.ext, "pdf");
  assert.equal(sniff(Buffer.from("<script>")), null);
  assert.equal(safeNext("/topic/x?y=1"), "/topic/x?y=1");
  for (const bad of ["//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)", "", null]) assert.equal(safeNext(bad), null);
});

const tries = (n: number, ok: (i: number) => boolean, level: (i: number) => number, id = (i: number) => `q${i}`): Try[] => Array.from({ length: n }, (_, i) => ({ questionId: id(i), ok: ok(i), sec: 60, target: 60, level: level(i) }));
test("mastery levels come from answers, not from reading or repeating one question", () => {
  const none = { notesDone: false, revised: 0 };
  assert.equal(gauge([], none).level, "NOT_STARTED");
  assert.equal(gauge([], { notesDone: true, revised: 9 }).level, "LEARNING", "reading alone never goes past Learning");
  assert.equal(gauge(tries(50, () => true, () => 5, () => "same"), { notesDone: true, revised: 5 }).level, "LEARNING", "one question fifty times is one question");
  assert.equal(gauge(tries(12, () => true, (i) => (i < 4 ? 5 : 2)), { notesDone: true, revised: 1 }).level, "MASTERED");
  assert.equal(gauge(tries(12, () => true, (i) => (i < 4 ? 5 : 2)), none).level, "ADVANCED", "mastered also needs a later revision");
  assert.equal(gauge(tries(12, () => true, () => 2), { notesDone: true, revised: 3 }).level, "PROFICIENT", "easy questions alone are not Advanced");
  assert.equal(gauge(tries(12, () => false, () => 2), none).level, "LEARNING");
});
test("adaptive level: up after two right, down after a wrong one, always 1 to 5", () => {
  assert.equal(nextLevel([], 0), 1); assert.equal(nextLevel([], 80), 4);
  assert.equal(nextLevel([{ ok: true, level: 3 }, { ok: true, level: 3 }], 50), 4);
  assert.equal(nextLevel([{ ok: true, level: 3 }], 50), 3);
  assert.equal(nextLevel([{ ok: false, level: 3 }], 90), 2);
  assert.equal(nextLevel([{ ok: false, level: 1 }], 0), 1);
  assert.equal(nextLevel([{ ok: true, level: 5 }, { ok: true, level: 5 }], 99), 5);
});
test("question checks: broken keys, options and maths are blocked; copies are found, practice variants are not", () => {
  const q = { type: "MCQ", source: "PRACTICE", statement: "Find $x$.", solution: "It is $2$.", numericalAnswer: null, matchLists: null, level: 1, pyqYear: null, sourceAttribution: null, options: [{ text: "1", isCorrect: false, explanation: "" }, { text: "2", isCorrect: true, explanation: "" }] };
  assert.deepEqual(blockers(q), []);
  assert.equal(blockers({ ...q, options: q.options.map((o) => ({ ...o, isCorrect: true })) }).length, 1);
  assert.equal(blockers({ ...q, options: [q.options[1], { ...q.options[1], isCorrect: false }] }).length, 1);
  assert.equal(blockers({ ...q, type: "NUMERICAL", options: [] }).length, 1);
  assert.equal(blockers({ ...q, source: "PYQ" }).length, 1, "a past question needs its year and source");
  assert.ok(mathProblem("cost $5")); assert.ok(mathProblem("$\\frac{1}$")); assert.equal(mathProblem("$\\frac{1}{2}$ and \\$5"), null);
  const s = (id: string, statement: string) => ({ id, statement, options: [] });
  const one = "A block of mass 2 kg slides down a rough incline from rest. Find its final speed.";
  assert.equal(duplicates([s("a", one), s("b", one.toUpperCase())])[0].kind, "Same");
  assert.equal(duplicates([s("a", one), s("b", one.replace("2 kg", "7 kg"))]).length, 0);
});
test("import: CSV quoting, real .xlsx bytes, answers and missing columns", () => {
  assert.deepEqual(parseCsv('\ufeffa,b\r\n"x, ""y""\nz",2\n\n'), [["a", "b"], ['x, "y"\nz', "2"]]);
  assert.throws(() => parseCsv('a,"b'));
  const cell = (ref: string, v: string) => `<c r="${ref}" t="inlineStr"><is><t>${v}</t></is></c>`;
  const xlsx = zipSync({ "xl/sharedStrings.xml": strToU8("<sst><si><t>type</t></si></sst>"), "xl/worksheets/sheet1.xml": strToU8(`<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c>${cell("C1", "a &lt; b")}</row><row r="2"><c r="B2"><v>7</v></c></row></sheetData></worksheet>`) });
  assert.deepEqual(parseXlsx(xlsx), [["type", "", "a < b"], ["", "7"]]);
  assert.throws(() => parseXlsx(strToU8("not a zip")));
  assert.throws(() => rowsToQuestions([["type"], ["MCQ"]]), /Missing/);
  const [q] = rowsToQuestions([["type", "chapterSlug", "difficulty", "statement", "solution", "optionA", "optionB", "correct"], ["mcq", "optics", "easy", "S", "T", "1", "2", "b"]]);
  assert.equal(q.type, "MCQ"); assert.deepEqual(q.options.map((o) => o.isCorrect), [false, true]);
});
test("community: contact details, links and abuse are refused; physics numbers are not", () => {
  for (const bad of ["mail me a.b@gmail.com", "call 98765 43210", "+91-9876543210", "see www.site.com", "join my telegram", "https://x.y"]) assert.ok(postProblem(bad), bad);
  for (const ok of ["Take $c = 299792458$ m/s", "The mass is 6.02 and e.g. the charge is 1.6", "Why is $9876543210$ here?", "Use v = u + at for t = 10 s"]) assert.equal(postProblem(ok), null, ok);
});
test("ranking: ties share a rank and the percentile counts participants only", () => {
  const r = rankList([{ score: 50, accuracy: 50, usedSec: 10 }, { score: 90, accuracy: 80, usedSec: 10 }, { score: 50, accuracy: 50, usedSec: 10 }]);
  assert.deepEqual(r.map((x) => [x.score, x.rank]), [[90, 1], [50, 2], [50, 2]]);
  assert.ok(r.every((x) => x.percentile >= 0 && x.percentile <= 100) && r[0].percentile > r[1].percentile);
});
test("exam warnings: one action that fires several browser events is one warning; connection loss is never one", () => {
  const t = new Date("2026-12-26T06:00:00Z");
  assert.equal(isNewWarning("TAB_HIDDEN", null, t), true);
  assert.equal(isNewWarning("WINDOW_BLUR", t, new Date(t.getTime() + 500)), false);
  assert.equal(isNewWarning("WINDOW_BLUR", t, new Date(t.getTime() + 9000)), true);
  for (const k of ["OFFLINE", "RELOADED", "CAMERA_LOST", "NO_FACE"]) assert.equal(isNewWarning(k, null, t), false, k);
});
test("Formula Arena: wrong answers cost, blanks do not, speed counts only after 7 right", () => {
  const deck = Array.from({ length: 10 }, (_, i) => ({ slug: `f${i}`, prompt: "", tex: false, options: [], answer: 0 }));
  assert.equal(arenaScore(deck, Array(10).fill(null), 5).score, 0);
  assert.equal(arenaScore(deck, [0, 0, 1, ...Array(7).fill(null)], 1).score, 175);
  assert.equal(arenaScore(deck, Array(10).fill(1), 1).score, 0, "never below zero");
  assert.equal(arenaScore(deck, Array(10).fill(0), 75).score, 1100);
});
test("analytics: no score estimate without enough papers; a range with it", () => {
  assert.equal(estimate([{ score: 100, max: 300 }]), null);
  const e = estimate(Array.from({ length: 6 }, (_, i) => ({ score: 100 + i * 10, max: 300 })));
  assert.ok(e); assert.ok(JSON.stringify(e).length > 5);
  assert.ok(Array.isArray(marksLost([])));
});
test("graph plotter: maths only, no code; slope, area and roots are right", () => {
  const f = parseFunction("x^2 - 4");
  assert.equal(f(3), 5); assert.ok(Math.abs(slope(f)(3) - 6) < 1e-3); assert.ok(Math.abs(area(f, 0, 3)! + 3) < 1e-3);
  assert.deepEqual(roots(f, -5, 5).map((x) => Math.round(x)), [-2, 2]);
  assert.ok(Math.abs(parseFunction("2sin(x)")(Math.PI / 2) - 2) < 1e-9);
  for (const bad of ["alert(1)", "x;x", "constructor", "process.exit()", ""]) assert.throws(() => parseFunction(bad), bad || "empty");
});
test("smart notes without AI: cards and quiz use only lines from the text", () => {
  const text = "- **Impulse** is force multiplied by time.\n- **Momentum** is mass multiplied by velocity.\n- **Work** is force times displacement along it.\n- Momentum is conserved only when no external force acts on the system.";
  assert.ok(docCards(text).length >= 3); assert.ok(docQuiz(text).length > 0);
});
test("seeded picks are the same for everyone and never repeat a question", () => {
  const list = Array.from({ length: 50 }, (_, i) => i);
  const a = pickSeeded(list, 10, "day-1"); assert.deepEqual(a, pickSeeded(list, 10, "day-1")); assert.equal(new Set(a).size, 10); assert.notDeepEqual(a, pickSeeded(list, 10, "day-2"));
});

test("roll numbers start with the year the student sits JEE", () => {
  const dec = new Date("2026-12-26T12:00:00+05:30"), july = new Date("2027-07-01T12:00:00+05:30");
  assert.equal(rollText(batchOf("Class 12", dec)!, 1), "27JE001"); assert.equal(rollText(batchOf("Class 11", dec)!, 1), "28JE001");
  assert.equal(batchOf("Class 12 passed (repeater)", dec), 2027); assert.equal(batchOf(" ", dec), null);
  assert.equal(batchOf("Class 12", july), 2028, "a Class 11 student who moves up stays in the 2028 batch");
  assert.equal(rollText(2027, 1204), "27JE1204");
});

test("the timetable has two DPPs on Tue, Thu and Sat and a test on Sunday at 6 pm, to the end of May 2027", () => {
  const all = allSlots(), dayOf = (s: { day: string }) => new Date(`${s.day}T00:00:00Z`).getUTCDay();
  assert.equal(new Set(all.map((s) => s.id)).size, all.length);
  assert.equal(all[0].day, "2026-12-26"); assert.ok(all.at(-1)!.day <= "2027-05-31" && all.at(-1)!.day >= "2027-05-29");
  for (const s of all) assert.ok(s.series === "DPP" ? [2, 4, 6].includes(dayOf(s)) : dayOf(s) === 0, s.id);
  for (let t = Date.parse("2026-12-26"); t <= Date.parse("2027-05-31"); t += 86400_000) { const d = new Date(t), n = slotsFor(d.toISOString().slice(0, 10)).length; assert.equal(n, [1, 2, 0, 2, 0, 2, 0].map((_, i) => ([2, 4, 6].includes(i) ? 2 : i === 0 ? 1 : 0))[d.getUTCDay()]); }
  const sunday = all.find((s) => s.series === "WEEKLY")!; assert.equal(sunday.opens.toISOString(), "2026-12-27T12:30:00.000Z", "6 pm in India");
  assert.equal(slotOf(sunday.id)!.title, sunday.title); assert.equal(slotOf("dpp-2026-12-28-1"), null, "a Monday has no DPP"); assert.equal(slotOf("weekly-2026-12-21"), null);
});
test("papers take the questions that have rested longest", () => {
  const pool = Array.from({ length: 6 }, (_, i) => ({ id: `q${i}`, chapterId: `c${i % 3}` })), last = new Map([["q0", 9], ["q1", 8], ["q2", 7]]);
  assert.deepEqual(pickRested(pool, 3, last, (l) => [...l]).map((q) => q.id), ["q3", "q4", "q5"]);
  const four = pickRested(pool, 4, last, (l) => [...l]).map((q) => q.id); assert.equal(four[3], "q2", "then the one used longest ago"); assert.equal(pickRested(pool, 9, last, (l) => [...l]).length, 6);
});

test("students have no file pickers: only admin screens may take a file", () => {
  const bad: string[] = [], look = (dir: string) => { for (const f of readdirSync(dir, { withFileTypes: true })) { const p = `${dir}/${f.name}`; if (f.isDirectory()) { if (!["node_modules", ".next", "out"].includes(f.name) && p !== "src/app/(app)/admin") look(p); } else if (/\.tsx?$/.test(f.name) && /type="file"|type: "file"|showOpenFilePicker|FileReader/.test(readFileSync(p, "utf8"))) bad.push(p); } };
  look("src"); look("pages-site");
  assert.deepEqual(bad, []);
});
