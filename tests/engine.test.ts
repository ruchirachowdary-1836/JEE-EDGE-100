/* Sums and rules behind the newer features. No server or database needed. Run: npm run test:unit */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SETTINGS } from "../src/lib/config";
import { gains, readiness, type Evidence } from "../src/lib/readiness";
import { additions, draftDay, type DailyFacts } from "../src/lib/daily";
import { fitsTypes, pickSet, struggling, wantedLevel, type Candidate } from "../src/lib/practice";
import { autoCategory } from "../src/lib/mistake-category";
import { readSureness } from "../src/lib/doubt-levels";
import { AiError, geminiBody, provider, readGemini } from "../src/lib/ai-providers";
import { allowed, isPremium } from "../src/lib/features";
import { formulaLevel } from "../src/lib/formula-mastery";
import { paceAccuracy, revisionEffect } from "../src/lib/insights";
import { questionSchema } from "../src/lib/admin-schemas";
import { fullStatement } from "../src/lib/statement";
import { PASSAGES } from "../content/passages";

const none: Evidence = { chapters: [{ score: 0, weight: 5 }], papers: [], answers: [], activeDays: 0, revised: 0, overdue: 0 };
const { main, advanced } = DEFAULT_SETTINGS.readiness;

test("readiness: weights total 100, no data gives 0, and perfect work gives 100", () => {
  for (const w of [main, advanced]) assert.equal(Object.values(w).reduce((a, b) => a + b), 100);
  const empty = readiness("MAIN", none, main); assert.equal(empty.score, 0); assert.equal(empty.measured, 0); assert.ok(empty.parts.every((p) => p.value === null));
  const full: Evidence = { chapters: [{ score: 100, weight: 5 }], papers: [100], answers: Array.from({ length: 40 }, () => ({ ok: true, sec: 50, target: 100 })), activeDays: 14, revised: 20, overdue: 0 };
  assert.equal(readiness("ADVANCED", full, advanced).score, 100); assert.equal(gains(readiness("MAIN", full, main)).length, 0);
});
test("readiness: a few lucky answers do not look like full accuracy, and negative papers count as 0", () => {
  const few = readiness("MAIN", { ...none, answers: Array.from({ length: 3 }, () => ({ ok: true, sec: 0, target: 100 })) }, main);
  assert.equal(few.parts.find((p) => p.key === "accuracy")!.value, 10); assert.equal(few.parts.find((p) => p.key === "speed")!.value, null);
  assert.equal(readiness("MAIN", { ...none, papers: [-10, 50] }, main).parts.find((p) => p.key === "mocks")!.value, 25);
});

const facts: DailyFacts = { dueCards: 50, dueMistakes: 3, weak: [1, 2, 3].map((n) => ({ id: `t${n}`, slug: `t${n}`, name: `Topic ${n}`, score: 30, wrong: 4 })), plan: [{ id: "p", title: "Study optics", detail: "", kind: "STUDY", minutes: 60, chapterSlug: "optics" }], test: { id: "m", title: "Daily test", minutes: 30 }, questionTarget: 40, level: "INTERMEDIATE" };
test("daily plan: built from what is due, one weak topic for a beginner, and it does not pile up", () => {
  const d = draftDay(facts); assert.deepEqual(d.map((t) => t.kind), ["REVISION", "MISTAKES", "WEAK", "WEAK", "PLAN", "TEST", "QUESTIONS"]); assert.equal(d[0].goal, 30);
  assert.equal(draftDay({ ...facts, level: "BEGINNER" }).filter((t) => t.kind === "WEAK").length, 1);
  assert.equal(additions(d, d).length, 0);
  const later = draftDay({ ...facts, weak: [{ id: "t9", slug: "t9", name: "T9", score: 20, wrong: 9 }] }); assert.equal(additions(d, later).length, 0, "a third weak topic was added");
  assert.deepEqual(draftDay({ ...facts, dueCards: 0, dueMistakes: 0, weak: [], plan: [], test: null }).map((t) => t.kind), ["QUESTIONS"]);
});

const q = (id: string, topicId: string, level: number, last: boolean | null = null, passageId: string | null = null): Candidate => ({ id, topicId, level, last, passageId });
test("adaptive sets: basics for a struggling topic, hard questions for a strong one", () => {
  assert.ok(struggling({ score: 20, tries: 5 })); assert.ok(!struggling({ score: 20, tries: 1 })); assert.equal(wantedLevel(undefined), 2); assert.equal(wantedLevel({ score: 90, tries: 20 }), 5);
  const pool = ["weak", "good"].flatMap((t) => [1, 2, 3, 4, 5].map((l) => q(`${t}${l}`, t, l))), st = new Map([["weak", { score: 15, tries: 8 }], ["good", { score: 90, tries: 30 }]]);
  assert.deepEqual(pickSet(pool, st, 2, true, () => 0.5), ["weak1", "good5"]);
  assert.deepEqual(pickSet([q("a", "x", 2, true), q("b", "x", 2, false), q("c", "x", 2)], new Map(), 1, true, () => 0.5), ["c"]);
});
test("sets keep a paragraph's questions together, never repeat, and never go over the count", () => {
  const pool = [q("s1", "x", 2), q("s2", "x", 2), q("p1", "x", 5, null, "P"), q("p2", "x", 5, null, "P"), q("p3", "x", 5, null, "P")];
  for (let i = 0; i < 200; i++) { const s = pickSet(pool, new Map(), 4, i % 2 === 0); assert.equal(new Set(s).size, s.length); assert.ok(s.length <= 4); const at = s.flatMap((x, k) => (x.startsWith("p") ? [k] : [])); assert.ok(at.length === 0 || (at.length === 3 && at[2] - at[0] === 2), s.join()); }
  assert.ok(fitsTypes(["INTEGER"], { type: "NUMERICAL", numericalAnswer: 4, passageId: null })); assert.ok(!fitsTypes(["INTEGER"], { type: "NUMERICAL", numericalAnswer: 4.5, passageId: null })); assert.ok(fitsTypes(["PARAGRAPH"], { type: "MCQ", numericalAnswer: null, passageId: "P" }));
});

test("mistake type: a question solved before is a slip, unless it was rushed", () => {
  const base = { type: "MCQ", answer: null, given: null, optionNote: "", sec: 90, target: 100, occurrences: 1, solvedBefore: true };
  assert.equal(autoCategory(base), "SILLY"); assert.notEqual(autoCategory({ ...base, solvedBefore: false }), "SILLY"); assert.notEqual(autoCategory({ ...base, sec: 5 }), "SILLY");
});

test("doubt answers: the confidence line is read and removed, and a missing one means unsure", () => {
  assert.deepEqual(readSureness("x = 2\n\nCONFIDENCE: high"), { text: "x = 2", sure: true, why: "" });
  assert.deepEqual(readSureness("x = 2\n**CONFIDENCE: low - the picture is cut off**"), { text: "x = 2", sure: false, why: "the picture is cut off" });
  assert.equal(readSureness("x = 2").sure, false); assert.equal(readSureness("I have high confidence: high\nx = 2").text, "I have high confidence: high\nx = 2");
});

test("Gemini: request shape, thinking is hidden, and refusals and cut-offs are errors", () => {
  const b = geminiBody({ system: "S", turns: [{ role: "user", text: "a", image: { type: "image/png", data: "AA" } }, { role: "assistant", text: "b" }, { role: "user", text: "c" }], effort: "low", maxTokens: 1000, schema: { type: "object" } });
  assert.deepEqual(b.contents.map((c) => c.role), ["user", "model", "user"]); assert.equal(b.generationConfig.responseMimeType, "application/json"); assert.ok(b.generationConfig.maxOutputTokens > 1000); assert.ok(!JSON.stringify(b).includes("key"));
  const ok = readGemini({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: "secret", thought: true }, { text: "42" }] } }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 2, thoughtsTokenCount: 9 } }, "m"); assert.equal(ok.text, "42"); assert.equal(ok.outputTokens, 11);
  const fault = (f: string) => (e: unknown) => e instanceof AiError && e.fault === f;
  assert.throws(() => readGemini({ promptFeedback: { blockReason: "SAFETY" } }, "m"), fault("declined")); assert.throws(() => readGemini({ candidates: [{ finishReason: "MAX_TOKENS" }] }, "m"), fault("long"));
});
test("AI provider: the named one wins, otherwise the one with a key", () => {
  const keep = { ...process.env };
  try {
    for (const k of ["AI_PROVIDER", "ANTHROPIC_API_KEY", "GEMINI_API_KEY"]) delete process.env[k];
    process.env.GEMINI_API_KEY = "x"; assert.equal(provider().id, "gemini"); process.env.ANTHROPIC_API_KEY = "y"; assert.equal(provider().id, "anthropic"); process.env.AI_PROVIDER = "gemini"; assert.equal(provider().id, "gemini");
  } finally { for (const k of ["AI_PROVIDER", "ANTHROPIC_API_KEY", "GEMINI_API_KEY"]) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; } }
});

test("access: nothing is locked while plans are off, and premium ends on its date", () => {
  assert.equal(DEFAULT_SETTINGS.plans.enabled, false);
  assert.ok(allowed("OFFLINE", { enabled: false, premiumFeatures: ["OFFLINE"] }, false)); assert.ok(!allowed("OFFLINE", { enabled: true, premiumFeatures: ["OFFLINE"] }, false)); assert.ok(allowed("ADVANCED_ARENA", { enabled: true, premiumFeatures: ["OFFLINE"] }, false));
  assert.ok(!isPremium({ tier: "PREMIUM", endsAt: new Date(0) })); assert.ok(isPremium({ tier: "PREMIUM", endsAt: null })); assert.ok(!isPremium(null));
});
test("formula levels, pace and revision effect", () => {
  assert.deepEqual([null, { run: 0, total: 3 }, { run: 2, total: 5 }, { run: 4, total: 4 }].map(formulaLevel), ["NEW", "LEARNING", "KNOWN", "MASTERED"]);
  assert.deepEqual(paceAccuracy([{ ok: true, sec: 50, target: 100 }, { ok: false, sec: 300, target: 100 }]).map((p) => [p.n, p.accuracy]), [[1, 100], [0, 0], [0, 0], [1, 0]]);
  const D = 86400_000;
  assert.deepEqual(revisionEffect([{ q: "a", ok: false, at: 0 }, { q: "b", ok: true, at: 0 }, { q: "c", ok: false, at: 0 }, { q: "a", ok: true, at: 1000 }, { q: "c", ok: true, at: 1000 }, { q: "a", ok: false, at: 2 * D }]), { wrong: 2, retried: 1, fixed: 0 });
});

test("question import: Advanced past papers, paragraphs and exam labels follow the rules", () => {
  const base = { source: "PYQ", type: "MULTIPLE", chapterSlug: "optics", difficulty: "HARD", statement: "A long enough statement", options: [1, 2, 3, 4].map((n) => ({ text: `o${n}`, isCorrect: n < 3, explanation: "because" })), solution: "A long enough solution", conceptTested: "c", formulaUsed: "f", whyFormula: "w", commonMistakes: "m", approxTimeSec: 100, pyqYear: 2024, pyqSession: "Paper 1", sourceAttribution: "official paper" };
  const says = (x: object) => { const r = questionSchema.safeParse(x); return r.success ? "" : r.error.issues.map((i) => i.message).join("|"); };
  assert.equal(says({ ...base, exam: "ADVANCED" }), ""); assert.match(says(base), /ADVANCED/); assert.match(says({ ...base, exam: "ADVANCED", sourceAttribution: "" }), /./);
  assert.match(says({ ...base, exam: "MAIN", source: "PRACTICE", level: 4 }), /not used in JEE Main/); assert.match(says({ ...base, exam: "ADVANCED", passageBody: "Some text" }), /title/);
  assert.equal(fullStatement({ statement: "S" }), "S"); assert.match(fullStatement({ statement: "S", passage: { title: "T", body: "B" } }), /T[\s\S]*B[\s\S]*S/);
});

test("paragraph sets: every answer worked out again another way", () => {
  const ans = (slug: string, i: number) => PASSAGES.find((p) => p.slug === slug)!.questions[i], near = (a: number, b: number, tol = 0.01) => assert.ok(Math.abs(a - b) <= tol, `${a} vs ${b}`);
  // the cylinder, stepped down the slope in small times with friction found from the torque equation
  const a = (10 * 0.5) / 1.5; let v = 0, s = 0; const dt = 1e-5; while (s < 2.7 / 0.5) { v += a * dt; s += v * dt; } near(v, ans("rolling-cylinder", 1).answer!); near(a, 10 / 3, 1e-9);
  // the circuit, by node voltage: (12 - V)/(1 + 3) = V/6 + V/3
  const V = 3 / (1 / 4 + 1 / 6 + 1 / 3), I = (12 - V) / 4; near(I, ans("battery-network", 0).answer!); near(I * I, 4); const I2 = 12 / 7; assert.ok(I2 < I && 12 - I2 > 12 - I && I2 ** 2 * 3 > V ** 2 / 3 && I2 ** 2 * 3 < I ** 2 * 3);
  // decay, stepped; and the Arrhenius slope
  let c = 1, t = 0; while (c > 0.5) { c -= 0.0693 * c * 1e-4; t += 1e-4; } near(t, ans("first-order-decay", 0).answer!); near((8.314 * 0.693) / (1 / 300 - 1 / 310) / 1000, ans("first-order-decay", 2).answer!, 0.5); near(1 - Math.exp(-0.0693 * 30), 7 / 8, 1e-3);
  // the chord, from its end points
  const x = [3 - Math.sqrt(8), 3 + Math.sqrt(8)]; near(Math.hypot(x[1] - x[0], x[1] - x[0]), ans("focal-chord", 0).answer!); near((x[0] - 1) * (x[1] - 1), -4);
  for (const p of PASSAGES) for (const z of p.questions) { const right = z.options?.filter((o) => o.correct).length; assert.ok(z.type === "NUMERICAL" ? Number.isFinite(z.answer) : z.type === "MCQ" ? right === 1 : right! >= 1, z.statement); assert.ok((z.options ?? []).every((o) => o.why)); }
});
