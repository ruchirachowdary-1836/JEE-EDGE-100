/* Checks of the exam room, adaptive learning, community, offline saving and the newer admin tools, against a running
 * server and its database. Run: npm run build && npm run start, then npm run test:platform
 * Creates throwaway users p-*@test.local and removes everything it made at the end. */
import { randomUUID } from "node:crypto";
import { allSlots, slotOf } from "../src/lib/timetable-plan";
import { BASE, check, Client, db, expect, results } from "./client";

const tag = Date.now().toString(36), pw = "E2e-Passw0rd-long", mail = (n: string) => `p-${n}-${tag}@test.local`;
const adminLogin = { email: process.env.SEED_ADMIN_EMAIL ?? "admin@jee-edge.local", password: process.env.SEED_ADMIN_PASSWORD ?? "Admin@JeeEdge2027" };
const admin = new Client("admin"), anon = new Client("anon"), [A, B, C, D] = ["a", "b", "c", "d"].map((n) => new Client(n));
const ids: Record<string, string> = {};
type Q = { id: string; type: string; numericalAnswer: number | null; options: { id: string; isCorrect: boolean }[] };
const reply = (q: Q, right: boolean) => (q.type === "NUMERICAL" ? { numericalResponse: right ? q.numericalAnswer! : q.numericalAnswer! + 999 } : { selectedOptionId: q.options.find((o) => o.isCorrect === right)!.id });
const blank = { selectedOptionId: null, numericalResponse: null };
const must = (r: { status: number; body: any }, status: number, what: string) => { expect(r.status === status, `${what}: ${r.status} ${JSON.stringify(r.body).slice(0, 200)}`); return r.body; };

async function main() {
  for (const c of [A, B, C, D]) {
    must(await c.req("POST", "/api/auth/register", { name: `Test ${c.label.toUpperCase()}`, email: mail(c.label), phone: "9876543210", password: pw }), 200, "register");
    ids[c.label] = (await db.user.findUniqueOrThrow({ where: { email: mail(c.label) } })).id;
  }
  must(await admin.req("POST", "/api/auth/login", adminLogin), 200, "admin login");

  const seeded = await db.mockExam.findUniqueOrThrow({ where: { id: "seed-starter-mock-1" }, include: { items: { orderBy: { order: "asc" }, include: { question: { include: { options: true } } } } } });
  // a ranked test of our own, so no real test or ranking is touched
  const ranked = await db.mockExam.create({ data: { title: `P-TEST ${tag}`, kind: "CUSTOM", series: "WEEKLY", durationMin: 60, ranked: true, publishStatus: "PUBLISHED", pattern: seeded.pattern as object, items: { create: seeded.items.map((i) => ({ questionId: i.questionId, order: i.order, section: i.section })) } } });
  const qs: Q[] = seeded.items.map((i) => i.question);
  const start = (c: Client, extra: object = {}, id = ranked.id) => c.req("POST", "/api/exams/start", { mode: "mock", mockExamId: id, consent: { camera: true, pictures: false }, ...extra });
  const save = (c: Client, at: string, q: Q, right: boolean, more: object = {}) => c.req("PUT", `/api/exams/${at}/response`, { questionId: q.id, ...blank, ...reply(q, right), state: "ANSWERED", timeDeltaSec: 30, ...more });

  await check("every new page opens for a student, and sends a visitor to sign in", async () => {
    const topic = await db.topic.findFirstOrThrow(), bad: string[] = [];
    const pages = ["/path", `/path/${topic.slug}`, "/doubts", "/quiz", "/bank", "/bank?q=friction", "/smart-notes", "/arena", "/challenges", "/analytics", "/revision", "/plan", "/labs/physics", "/labs/chemistry", "/labs/mathematics", "/community", "/downloads", "/rankings", `/rankings/${ranked.id}`, "/exams", `/exam-check/${ranked.id}`, "/chemistry", "/flashcards", "/focus", "/settings"];
    for (const p of pages) {
      const r = await A.req("GET", p); if (r.status !== 200 || /Application error|Something went wrong/.test(String(r.body))) bad.push(`${p} ${r.status}`);
      const v = await anon.req("GET", p); if (!(v.status >= 300 && v.status < 400 && v.location?.includes("/login"))) bad.push(`visitor ${p} ${v.status}`);
    }
    expect(!bad.length, bad.join("; "));
    for (const p of ["/offline", "/manifest.webmanifest", "/sw.js"]) expect((await anon.req("GET", p)).status === 200, `${p} needs signing in`);
    return `${pages.length} pages`;
  });
  await check("new admin pages open for an admin only; new admin APIs refuse students and visitors", async () => {
    const pages = ["", "/content", "/proctoring", "/moderation", "/announcements", "/audit", "/usage", "/questions", "/questions/quality", "/questions/draft", "/questions/import", "/mocks", "/timetable", "/settings", "/syllabus"];
    for (const p of pages) {
      const r = await admin.req("GET", "/admin" + p); expect(r.status === 200, `/admin${p}: ${r.status}`);
      const s = await A.req("GET", "/admin" + p); expect(s.status >= 300 && s.status < 400, `student opened /admin${p}: ${s.status}`);
    }
    for (const [m, p] of [["POST", "/api/admin/proctor"], ["GET", "/api/admin/proctor/snapshot/x"], ["POST", "/api/admin/moderation"], ["POST", "/api/admin/announcements"], ["POST", "/api/admin/timetable"], ["DELETE", "/api/admin/announcements?id=x"], ["POST", "/api/admin/ai"], ["POST", "/api/admin/mocks"]] as const) {
      const b = m === "POST" ? {} : undefined;
      expect((await A.req(m, p, b)).status === 403, `student ${m} ${p}`); expect((await anon.req(m, p, b)).status === 401, `visitor ${m} ${p}`);
    }
  });
  await check("new student APIs refuse visitors", async () => {
    for (const [m, p] of [["GET", "/api/path/next?topic=x"], ["POST", "/api/path/finish"], ["POST", "/api/ai/doubt"], ["POST", "/api/ai/mistake"], ["GET", "/api/tutor/x"], ["POST", "/api/study-docs"], ["PATCH", "/api/study-docs/x"], ["POST", "/api/arena"], ["POST", "/api/arena/x"], ["GET", "/api/offline?chapter=optics"], ["POST", "/api/community/threads"], ["POST", "/api/community/groups"], ["POST", "/api/community/report"], ["POST", "/api/exams/x/events"], ["POST", "/api/exams/x/snapshot"]] as const)
      expect((await anon.req(m, p, m === "GET" ? undefined : {})).status === 401, `${m} ${p}`);
  });

  // ───── exam room
  let atA = "";
  await check("no test starts without the camera", async () => {
    must(await start(A, { consent: undefined }), 400, "start without the camera"); expect((await db.mockAttempt.count({ where: { userId: ids.a, mockExamId: ranked.id } })) === 0, "an attempt was made");
  });
  await check("two starts at the same moment make one attempt", async () => {
    const r = await Promise.all([start(A), start(A), start(A)]);
    r.forEach((x) => must(x, 200, "start")); atA = r[0].body.attemptId;
    expect(new Set(r.map((x) => x.body.attemptId)).size === 1 && (await db.mockAttempt.count({ where: { userId: ids.a, mockExamId: ranked.id } })) === 1, "more than one attempt");
    expect((await db.mockAttempt.findUniqueOrThrow({ where: { id: atA } })).mode === "PROCTORED", "the camera check is missing");
    // the next checks also cover attempts from before the camera was compulsory
    await db.mockAttempt.update({ where: { id: atA }, data: { mode: "PRACTICE" } }); await db.proctorEvent.deleteMany({ where: { attemptId: atA } });
  });
  await check("the exam page holds no answers or solutions", async () => {
    const html = String((await A.req("GET", `/exams/${atA}`)).body);
    expect(html.includes(qs[0].id), "questions missing");
    expect(!/isCorrect|numericalAnswer|\\"solution\\"|"solution"|explanation/.test(html), "answer fields in the page");
  });
  await check("a late, older save cannot overwrite a newer answer", async () => {
    must(await save(A, atA, qs[0], true, { seq: 5 }), 200, "new save"); must(await save(A, atA, qs[0], false, { seq: 3 }), 200, "old save");
    const row = await db.mockResponse.findFirstOrThrow({ where: { mockAttemptId: atA, questionId: qs[0].id } });
    expect(qs[0].type === "NUMERICAL" ? row.numericalResponse === qs[0].numericalAnswer : row.selectedOptionId === (reply(qs[0], true) as any).selectedOptionId, "older answer won");
    expect(row.timeSpentSec === 30, `time counted twice: ${row.timeSpentSec}`);
  });
  await check("answers survive a reload, and the clock is the server's", async () => {
    const before = await db.mockAttempt.findUniqueOrThrow({ where: { id: atA } });
    const again = must(await start(A), 200, "restart"); expect(again.attemptId === atA && again.resumed, "a new attempt was made");
    expect((await db.mockAttempt.findUniqueOrThrow({ where: { id: atA } })).endsAt.getTime() === before.endsAt.getTime(), "the reload gave extra time");
    expect(String((await A.req("GET", `/exams/${atA}`)).body).includes((reply(qs[0], true) as any).selectedOptionId ?? String(qs[0].numericalAnswer)), "saved answer not sent back");
  });
  await check("without consent, camera events are refused; leaving the page is only noted", async () => {
    must(await A.req("POST", `/api/exams/${atA}/events`, { kind: "NO_FACE" }), 409, "event"); const left = must(await A.req("POST", `/api/exams/${atA}/events`, { kind: "TAB_HIDDEN" }), 200, "note"); expect(left.interruptions === 1, "not noted");
    const row = await db.mockAttempt.findUniqueOrThrow({ where: { id: atA } }); expect(!row.flaggedAt && row.status === "IN_PROGRESS", "a note changed the attempt"); must(await A.req("POST", `/api/exams/${atA}/snapshot`, { jpeg: "/9j/AAAA" }), 409, "snapshot");
  });
  await check("when time runs out the server closes and marks the test by itself", async () => {
    for (let i = 1; i < 6; i++) must(await save(A, atA, qs[i], i < 4), 200, "save"); // with question 1: 4 right, 2 wrong = 14
    await db.mockAttempt.update({ where: { id: atA }, data: { endsAt: new Date(Date.now() - 60_000) } });
    must(await save(A, atA, qs[10], true), 409, "save after time");
    const page = await A.req("GET", `/exams/${atA}`); expect((page.location ?? "").endsWith(`/exams/${atA}/result`), `not sent to the result: ${page.status}`);
    const at = await db.mockAttempt.findUniqueOrThrow({ where: { id: atA } }); expect(at.status === "SUBMITTED" && at.score === 14, `${at.status} ${at.score}`);
    expect((await A.req("GET", `/exams/${atA}/result`)).status === 200, "result page"); expect((await B.req("GET", `/exams/${atA}/result`)).status === 404, "another student opened it");
  });
  let atB = "";
  await check("camera-checked attempt: consent stored, one action is one warning, the limit flags but never ends the test", async () => {
    must(await start(B, { consent: { camera: false, pictures: false } }), 400, "start without camera consent");
    atB = must(await start(B, { consent: { camera: true, pictures: false, browser: "test" } }), 200, "start").attemptId;
    const at = await db.mockAttempt.findUniqueOrThrow({ where: { id: atB } }); expect(at.mode === "PROCTORED" && at.consentAt, "consent missing");
    const ev = async (kind: string) => must(await B.req("POST", `/api/exams/${atB}/events`, { kind }), 200, kind);
    expect((await ev("TAB_HIDDEN")).warnings === 1 && (await ev("WINDOW_BLUR")).warnings === 1 && (await ev("FULLSCREEN_EXIT")).warnings === 1, "one action counted several times");
    expect((await ev("OFFLINE")).warnings === 1 && (await ev("CAMERA_LOST")).warnings === 1 && (await ev("NO_FACE")).warnings === 1, "an unreliable event became a warning");
    for (let i = 0; i < 2; i++) { await db.proctorEvent.updateMany({ where: { attemptId: atB }, data: { createdAt: new Date(Date.now() - 60_000) } }); await ev("TAB_HIDDEN"); }
    const f = await db.mockAttempt.findUniqueOrThrow({ where: { id: atB } }); expect(f.flaggedAt && f.status === "IN_PROGRESS", "not flagged, or the test was ended");
    must(await B.req("POST", `/api/exams/${atB}/snapshot`, { jpeg: "/9j/AAAA" }), 403, "picture without consent");
    must(await C.req("POST", `/api/exams/${atB}/events`, { kind: "TAB_HIDDEN" }), 404, "another student's event"); must(await B.req("POST", `/api/exams/${atB}/events`, { kind: "MADE_UP" }), 400, "unknown event");
  });
  await check("during a test: no doubt solver, community, offline copy or step-by-step help", async () => {
    must(await B.req("POST", "/api/ai/doubt", { mode: "EXPLAIN", turns: [{ role: "user", text: "Explain friction" }] }), 409, "doubt solver");
    must(await B.req("GET", `/api/tutor/${qs[0].id}`), 409, "tutor"); must(await B.req("GET", "/api/offline?chapter=optics"), 409, "offline copy");
    must(await B.req("POST", "/api/community/threads", { title: "Need help now", body: "How do I do question 3 here?" }), 409, "community");
  });
  await check("ranking: first attempts only, marks from the server, an admin decision removes or restores a flagged attempt", async () => {
    for (let i = 0; i < 6; i++) must(await save(B, atB, qs[i], true), 200, "save"); must(await B.req("POST", `/api/exams/${atB}/submit`), 200, "submit"); // 24
    const again = must(await start(A), 200, "second try").attemptId; for (let i = 0; i < 20; i++) await save(A, again, qs[i], true); must(await A.req("POST", `/api/exams/${again}/submit`), 200, "submit");
    const eligible = await db.mockAttempt.findMany({ where: { mockExamId: ranked.id, rankEligible: true, status: "SUBMITTED" } }); expect(eligible.length === 2 && !eligible.some((a) => a.id === again), "a second try is ranked");
    const page = async () => String((await A.req("GET", `/rankings/${ranked.id}`)).body).replace(/<!-- -->/g, "");
    let html = await page(); expect(html.includes("Test B.") && html.includes("Test A."), "names missing"); expect(!html.includes(mail("b")) && !/official (All India )?rank/i.test(html.replace(/not an? (official|All India)[^.]*\./gi, "")), "shows an email or claims an official rank");
    must(await admin.req("POST", "/api/admin/proctor", { attemptId: atB, result: "UPHELD" }), 400, "removal without a reason");
    must(await admin.req("POST", "/api/admin/proctor", { attemptId: atB, result: "UPHELD", note: "Test reason" }), 200, "uphold"); expect(!(await page()).includes("Test B."), "still ranked");
    must(await admin.req("POST", "/api/admin/proctor", { attemptId: atB, result: "CLEARED" }), 200, "clear"); html = await page(); expect(html.includes("Test B."), "not restored");
    expect((await db.mockAttempt.findUniqueOrThrow({ where: { id: atB } })).score === 24, "marks changed"); expect((await admin.req("GET", `/admin/proctoring/${atB}`)).status === 200, "review page");
  });
  await check("a scheduled test: one attempt while open, shut for 24 hours after closing, then open for practice outside the ranking", async () => {
    const H = 3600_000, at = (h: number) => new Date(Date.now() + h * H), move = (o: number, c: number) => db.mockExam.update({ where: { id: ranked.id }, data: { opensAt: at(o), closesAt: at(c) } });
    await move(-5, 1); must(await start(A), 403, "second attempt while open");
    await move(-9, -1); must(await start(A), 403, "retake an hour after closing"); must(await start(C), 403, "first attempt an hour after closing");
    expect(String((await A.req("GET", `/exam-check/${ranked.id}`)).body).includes("opens again for practice"), "the page does not say when it opens");
    await move(-40, -25); const id = must(await start(A), 200, "practice after 24 hours").attemptId; must(await A.req("POST", `/api/exams/${id}/submit`), 200, "submit");
    expect(!(await db.mockAttempt.findUniqueOrThrow({ where: { id } })).rankEligible, "practice is ranked");
    await db.mockExam.update({ where: { id: ranked.id }, data: { opensAt: null, closesAt: null } });
  });
  await check("questions kept for full papers stay closed everywhere until that paper is taken", async () => {
    const r = await db.question.findFirstOrThrow({ where: { reserved: true }, include: { options: true } });
    must(await C.req("POST", "/api/attempts", { questionId: r.id, context: "PYQ", timeTakenSec: 5, ...reply(r, true) }), 403, "answered it"); must(await C.req("GET", `/api/tutor/${r.id}`), 403, "tutor"); must(await C.req("GET", `/api/questions/${r.id}/hints`), 403, "hints");
    expect(!String((await C.req("GET", `/q/${r.id}`)).body).includes(r.statement.slice(0, 40)), "page shows it"); must(await C.req("POST", "/api/community/threads", { title: "This question", body: "Discuss this one please", questionId: r.id }), 404, "discussed it");
  });
  await check("JEE Advanced paper: its own pattern and marks, part marks included", async () => {
    const at = must(await start(C, {}, "seed-advanced-1"), 200, "start").attemptId;
    const items = (await db.mockExam.findUniqueOrThrow({ where: { id: "seed-advanced-1" }, include: { items: { include: { question: { include: { options: true } } } } } })).items.map((i) => i.question);
    const m = items.find((q) => q.type === "MULTIPLE" && q.options.filter((o) => o.isCorrect).length >= 2)!, x = items.find((q) => q.type === "MATCH")!, n = items.find((q) => q.type === "NUMERICAL")!;
    must(await C.req("PUT", `/api/exams/${at}/response`, { questionId: m.id, ...blank, selectedOptionIds: [m.options.find((o) => o.isCorrect)!.id], state: "ANSWERED", timeDeltaSec: 5 }), 200, "multiple"); // +1
    must(await save(C, at, x, true), 200, "match"); must(await save(C, at, n, false), 200, "numerical"); must(await C.req("POST", `/api/exams/${at}/submit`), 200, "submit"); // +4, 0
    const s = await db.mockAttempt.findUniqueOrThrow({ where: { id: at } }); expect(s.score === 5, `score ${s.score}, expected 1 + 4 + 0`); expect((await C.req("GET", `/exams/${at}/result`)).status === 200, "result page"); return `${items.length} questions`;
  });

  // ───── learning
  await check("learning path: the level rises after right answers and falls after a wrong one; a round is judged from saved answers", async () => {
    const topic = await db.topic.findFirstOrThrow({ where: { slug: "friction" } }), levels: number[] = [], used: string[] = [];
    must(await C.req("POST", "/api/path/finish", { topic: topic.slug, questionIds: ["1", "2", "3", "4", "5"] }), 400, "finished without answering");
    for (const right of [true, true, true, true, false]) {
      const n = must(await C.req("GET", `/api/path/next?topic=${topic.slug}&skip=${used.join(",")}`), 200, "next"); expect(n.question && !JSON.stringify(n).includes("isCorrect"), "no question, or it carries the answer");
      const q = await db.question.findUniqueOrThrow({ where: { id: n.question.id }, include: { options: true } }); levels.push(n.level); used.push(q.id);
      must(await C.req("POST", "/api/attempts", { questionId: q.id, context: "REVISION", path: true, timeTakenSec: 30, ...reply(q, right) }), 200, "answer");
    }
    const after = must(await C.req("GET", `/api/path/next?topic=${topic.slug}`), 200, "next"); expect(levels[4] > levels[0], `levels ${levels}`);
    const last = await db.question.findUniqueOrThrow({ where: { id: used[4] } }); expect(after.level === Math.max(1, last.level! - 1), `after a wrong level-${last.level} answer: ${after.level}`);
    const done = must(await C.req("POST", "/api/path/finish", { topic: topic.slug, questionIds: used }), 200, "finish"); expect(await db.mistakeEntry.count({ where: { userId: ids.c, questionId: used[4] } }), "wrong answer not in the notebook"); return `levels ${levels.join(", ")} then ${after.level}; ${JSON.stringify(done).slice(0, 80)}`;
  });
  await check("step-by-step help gives one step at a time from the checked solution", async () => {
    const r = must(await C.req("GET", `/api/tutor/${qs[0].id}?shown=1`), 200, "tutor"); expect(r.shown.length === 1 && r.total > 1 && r.next, JSON.stringify(r).slice(0, 200));
  });
  await check("AI without a key: says so, still finds notes and questions, charges nothing", async () => {
    if (process.env.ANTHROPIC_API_KEY || process.env.GEMINI_API_KEY) return "skipped: a key is set";
    const r = must(await C.req("POST", "/api/ai/doubt", { mode: "EXPLAIN", turns: [{ role: "user", text: "Why does static friction act on a rolling wheel?" }] }), 200, "doubt");
    expect(r.text === null && r.ai.on === false && r.related.notes.length > 0 && r.related.questions.length > 0, JSON.stringify(r).slice(0, 200));
    expect(!r.related.questions.some((q: { href: string }) => q.href.includes("seed-mock-2027")), "offered a reserved question");
    must(await C.req("POST", "/api/study-docs", { title: "x y", kind: "REVISION", useAi: true, text: "Newton's laws of motion apply in inertial frames only." }), 503, "AI notes"); expect(!(await db.aiUsage.count({ where: { userId: ids.c, requests: { gt: 0 } } })), "a request was counted");
  });
  await check("smart notes: made without AI, editable, private", async () => {
    must(await C.req("POST", "/api/study-docs", { title: "x y", kind: "REVISION", useAi: true, image: "AAAA" }), 400, "a photo is not taken as notes");
    const id = must(await C.req("POST", "/api/study-docs", { title: "Friction cards", kind: "CARDS", useAi: false, topic: "friction" }), 200, "make").id;
    expect((await C.req("GET", `/smart-notes/${id}`)).status === 200 && (await A.req("GET", `/smart-notes/${id}`)).status === 404, "page access");
    must(await C.req("PATCH", `/api/study-docs/${id}`, { title: "Mine", body: "Q: a\nA: b" }), 200, "edit"); must(await A.req("PATCH", `/api/study-docs/${id}`, { title: "Hacked", body: "x" }), 404, "another student's edit"); must(await A.req("DELETE", `/api/study-docs/${id}`), 404, "another student's delete");
  });
  await check("Formula Arena: answers stay on the server, a round counts once", async () => {
    const r = must(await C.req("POST", "/api/arena", {}), 200, "start"); expect(r.questions.length === 10 && !/"answer"|"slug"/.test(JSON.stringify(r)), "answers sent to the browser");
    const deck = (await db.arenaRun.findUniqueOrThrow({ where: { id: r.id } })).deck as { answer: number }[], answers = deck.map((q) => q.answer);
    must(await A.req("POST", `/api/arena/${r.id}`, { answers }), 404, "another student"); const done = must(await C.req("POST", `/api/arena/${r.id}`, { answers }), 200, "finish"); expect(done.correct === 10 && done.score > 1000, JSON.stringify(done).slice(0, 100)); must(await C.req("POST", `/api/arena/${r.id}`, { answers }), 409, "second finish");
  });
  await check("challenges: only today's questions count, points once per question", async () => {
    const html = String((await D.req("GET", "/challenges")).body), pool = await db.question.findMany({ where: { reserved: false, publishStatus: "PUBLISHED", type: { in: ["MCQ", "NUMERICAL"] } }, include: { options: true } });
    const today = pool.filter((q) => html.includes(q.id)); expect(today.length === 15, `${today.length} questions on the page, expected 5 + 10`);
    must(await D.req("POST", "/api/attempts", { questionId: pool.find((q) => !html.includes(q.id))!.id, context: "CHALLENGE", timeTakenSec: 5, ...reply(pool.find((q) => !html.includes(q.id))!, true) }), 400, "a question outside the challenge");
    for (let i = 0; i < 2; i++) must(await D.req("POST", "/api/attempts", { questionId: today[0].id, context: "CHALLENGE", timeTakenSec: 30, ...reply(today[0], true) }), 200, "answer");
    const row = String((await D.req("GET", "/challenges")).body).replace(/<!-- -->/g, ""); expect(row.includes("Test D."), "not on the board");
  });

  // ───── offline
  await check("offline: a chapter can be saved; answers given offline arrive once, for their owner only", async () => {
    const pack = must(await D.req("GET", "/api/offline?chapter=laws-of-motion"), 200, "chapter"); expect(pack.owner === ids.d && pack.notes.length && pack.cards.length && pack.questions.length, "incomplete copy"); expect(pack.questions.every((q: { level: number }) => q.level === 1), "locked questions included");
    const q = await db.question.findUniqueOrThrow({ where: { id: pack.questions[0].id }, include: { options: true } }), at = Date.now() - 3600_000, body = (owner: string, id = randomUUID(), when = at) => ({ questionId: q.id, context: "GYM", timeTakenSec: 20, ...reply(q, true), offline: { owner, id, at: when } });
    const one = body(ids.d), first = await Promise.all([D.req("POST", "/api/attempts", one), D.req("POST", "/api/attempts", one)]); expect(first.every((r) => r.status < 500 || r.status === 503) && first.some((r) => r.status === 200), first.map((r) => r.status).join());
    expect(must(await D.req("POST", "/api/attempts", one), 200, "again").already === true, "counted again"); const rows = await db.attempt.findMany({ where: { userId: ids.d, clientId: one.offline.id } }); expect(rows.length === 1 && Math.abs(+rows[0].createdAt - at) < 2000, "not stored once at its own time");
    must(await A.req("POST", "/api/attempts", body(ids.d)), 409, "another account"); const f = body(ids.d, randomUUID(), Date.now() + 9e8); must(await D.req("POST", "/api/attempts", f), 200, "future"); expect(+(await db.attempt.findFirstOrThrow({ where: { clientId: f.offline.id } })).createdAt <= Date.now() + 2000, "a date in the future was stored");
    return `${pack.notes.length} notes, ${pack.cards.length} cards, ${pack.questions.length} questions`;
  });

  // ───── community
  let thread = "", answer = "";
  await check("community: posts, replies and helpful marks work; contact details are refused", async () => {
    const post = (c: Client, body: string, more: object = {}) => c.req("POST", "/api/community/threads", { title: `P-TEST ${tag}`, body, chapterSlug: "optics", ...more });
    must(await post(A, "Message me on 98765 43210 please"), 400, "phone number"); must(await post(A, "Look at https://evil.example now"), 400, "link");
    thread = must(await post(A, "Why is the image virtual here? <script>alert(1)</script>", { kind: "DOUBT" }), 200, "post").id; answer = must(await B.req("POST", `/api/community/threads/${thread}`, { body: "Because the rays only appear to meet." }), 200, "reply").id;
    must(await B.req("POST", `/api/community/replies/${answer}`, { on: true }), 400, "own reply marked"); for (let i = 0; i < 2; i++) expect(must(await A.req("POST", `/api/community/replies/${answer}`, { on: true }), 200, "helpful").votes === 1, "counted twice");
    const html = String((await C.req("GET", `/community/${thread}`)).body); expect(html.includes("appear to meet") && !html.includes("<script>alert(1)") && !html.includes(mail("a")), "reply missing, or unsafe output"); must(await A.req("DELETE", `/api/community/threads/${thread}`), 409, "deleted others' work"); must(await C.req("DELETE", `/api/community/replies/${answer}`), 404, "deleted another's reply");
  });
  await check("moderation: three students' reports hide a post; an admin restores, verifies and closes", async () => {
    for (const c of [B, B, C]) must(await c.req("POST", "/api/community/report", { threadId: thread, reason: "Test report" }), 200, "report"); expect(!(await db.thread.findUniqueOrThrow({ where: { id: thread } })).hidden, "two students were enough");
    must(await D.req("POST", "/api/community/report", { threadId: thread, reason: "Test report" }), 200, "report"); expect((await C.req("GET", `/community/${thread}`)).status === 404, "still shown"); expect(String((await admin.req("GET", "/admin/moderation")).body).includes(`P-TEST ${tag}`), "admin queue");
    const act = async (type: string, id: string, action: string) => must(await admin.req("POST", "/api/admin/moderation", { type, id, action }), 200, action); await act("thread", thread, "keep"); await act("reply", answer, "verify"); await act("thread", thread, "lock");
    expect((await C.req("GET", `/community/${thread}`)).status === 200, "not restored"); must(await C.req("POST", `/api/community/threads/${thread}`, { body: "One more" }), 403, "reply to a closed discussion");
  });
  await check("study groups are private to their members", async () => {
    const g = must(await A.req("POST", "/api/community/groups", { action: "create", name: `P group ${tag}` }), 200, "create").id, code = (await db.studyGroup.findUniqueOrThrow({ where: { id: g } })).code;
    const t = must(await A.req("POST", "/api/community/threads", { title: "Private plan", body: "Only for our group to read", groupId: g }), 200, "post").id;
    expect((await B.req("GET", `/community/${t}`)).status === 404 && (await B.req("GET", `/community/groups/${g}`)).status === 404, "outsider read it"); must(await B.req("POST", `/api/community/threads/${t}`, { body: "Hello" }), 404, "outsider replied"); must(await B.req("POST", "/api/community/threads", { title: "Let me in", body: "Posting into your group", groupId: g }), 403, "outsider posted");
    must(await B.req("POST", "/api/community/groups", { action: "join", code: "ZZZZZZZZ" }), 404, "wrong code"); must(await B.req("POST", "/api/community/groups", { action: "join", code }), 200, "join"); expect((await B.req("GET", `/community/${t}`)).status === 200, "member cannot read");
    for (const c of [A, B]) must(await c.req("POST", "/api/community/groups", { action: "leave", groupId: g }), 200, "leave"); expect(!(await db.studyGroup.findUnique({ where: { id: g } })), "an empty group stayed");
  });

  // ───── admin
  await check("admin: editing keeps the old version, copies are refused on import, changes are logged", async () => {
    const q = { source: "PRACTICE", type: "MCQ", chapterSlug: "optics", level: 1, difficulty: "EASY", statement: `P-TEST ${tag} which mirror makes a small upright image of a distant object?`, options: [{ text: "Convex", isCorrect: true, explanation: "yes" }, { text: "Concave", isCorrect: false, explanation: "no" }], solution: "A convex mirror always makes a small, upright, virtual image.", conceptTested: "x", formulaUsed: "x", whyFormula: "x", commonMistakes: "x" };
    const id = must(await admin.req("PUT", "/api/admin/questions", q), 200, "create").id; must(await admin.req("PUT", "/api/admin/questions", { ...q, id, solution: `${q.solution} Edited.` }), 200, "edit");
    const v = await db.questionVersion.findMany({ where: { questionId: id } }); expect(v.length === 1 && JSON.stringify(v[0]).includes("virtual image.") && !JSON.stringify(v[0]).includes("Edited"), "old version not kept"); expect((await db.question.findUniqueOrThrow({ where: { id } })).reviewStatus === "PENDING", "an edited question still counts as checked");
    must(await admin.req("POST", "/api/admin/questions", { questions: [q] }), 409, "copy imported"); const bad = must(await admin.req("PUT", "/api/admin/questions", { ...q, options: q.options.map((o) => ({ ...o, text: "Same" })) }), 200, "draft").id; must(await admin.req("POST", "/api/admin/review", { model: "question", id: bad, publishStatus: "PUBLISHED" }), 400, "broken question published");
    expect((await db.auditLog.count({ where: { target: `question:${id}` } })) === 2, "not logged"); for (const x of [id, bad]) must(await admin.req("DELETE", `/api/admin/questions?id=${x}`), 200, "delete");
  });
  await check("students get a lasting roll number and an ID card once their class and college are known", async () => {
    const setClass = async (c: Client, className: string, school = "Test College") => must(await c.req("PATCH", "/api/profile", { name: `Test ${c.label.toUpperCase()}`, className, school, examDate: "2028-01-20", dailyHours: 6, dailyQuestionTarget: 60 }), 200, "profile");
    const roll = async (c: Client) => (await db.user.findUniqueOrThrow({ where: { id: ids[c.label] } })).rollNo;
    const home = async (c: Client) => String((await c.req("GET", "/dashboard")).body);
    expect((await home(D)).includes("Add your class and college"), "no request for class and college"); expect((await roll(D)) === null, "roll number before the class is known");
    await Promise.all([setClass(A, "Class 12"), setClass(B, "Class 12"), setClass(C, "Class 11"), setClass(D, "Class 12 passed (repeater)")]);
    const [a, b, c, d] = await Promise.all([A, B, C, D].map(roll)), year = Number(a?.slice(0, 2));
    expect([a, b, c, d].every((r) => /^\d\dJE\d{3,}$/.test(r ?? "")), `format ${[a, b, c, d]}`); expect(new Set([a, b, c, d]).size === 4, `repeated number ${[a, b, c, d]}`);
    expect(b!.startsWith(`${year}JE`) && d!.startsWith(`${year}JE`) && c!.startsWith(`${year + 1}JE`), `batch ${[a, b, c, d]}`);
    const page = await home(A); for (const s of [a!, "Test College", "jee.edge100@gmail.com", "Founder"]) expect(page.includes(s), `card has no ${s}`);
    await setClass(A, "Class 12 passed (repeater)", "Another College"); expect((await roll(A)) === a, "roll number changed within the batch");
    await setClass(A, "Class 11"); const moved = await roll(A); expect(moved!.startsWith(`${year + 1}JE`) && moved !== c, `corrected class kept ${moved}`);
    await setClass(D, "", ""); expect((await home(D)).includes("Add your class and college") && (await roll(D)) === d, "emptied details");
    expect(String((await admin.req("GET", `/admin/students?q=${b}`)).body).includes(b!), "admin cannot search by roll number");
    return [a, b, c, d, moved].join(", ");
  });
  await check("announcements reach the dashboard and go when deleted", async () => {
    const id = must(await admin.req("POST", "/api/admin/announcements", { title: `P-TEST news ${tag}`, body: "Hello https://example.com/a.", days: 1 }), 200, "create").id; await db.announcement.update({ where: { id }, data: { expiresAt: new Date(0) } }); const all = String((await A.req("GET", "/announcements")).body); expect(all.includes(`P-TEST news ${tag}`) && all.includes('href="https://example.com/a"'), "an ended announcement is missing from the full list, or its link does not work"); expect(String((await A.req("GET", "/dashboard")).body).includes(`P-TEST news ${tag}`), "not shown"); must(await admin.req("DELETE", `/api/admin/announcements?id=${id}`), 200, "delete"); expect(!String((await A.req("GET", "/dashboard")).body).includes(`P-TEST news ${tag}`), "still shown");
  });
  await check("the timetable: papers, admin publish, hold, time and question changes, and nothing early for students", async () => {
    must({ status: (await A.req("GET", "/exams")).status, body: "" }, 200, "exams page");
    const slots = allSlots(), rows = await db.mockExam.findMany({ where: { id: { in: slots.map((s) => s.id) } }, include: { items: { include: { question: true } } } }); expect(rows.length === slots.length, `${rows.length} of ${slots.length} papers made`);
    const soon = rows.filter((r) => r.closesAt! > new Date() && r.opensAt!.getTime() < Date.now() + 13 * 86400_000); expect(soon.length > 0, "no papers soon");
    for (const r of soon) { const s = slotOf(r.id)!, n = 3 * (s.each.mcq + s.each.numerical); expect(r.items.length === n && new Set(r.items.map((i) => i.questionId)).size === n && r.items.every((i) => i.question.publishStatus === "PUBLISHED" && !i.question.reserved), `${r.id} has ${r.items.length} questions`); }
    const dpps = soon.filter((r) => r.series === "DPP"); for (const d of dpps) if (d.id.endsWith("-1")) { const two = dpps.find((x) => x.id === d.id.replace(/-1$/, "-2")); expect(!two || !two.items.some((i) => d.items.some((j) => j.questionId === i.questionId)), `${d.id} shares a question with DPP 2`); }
    // a far paper no student has touched; put back at the end
    const p = rows.filter((r) => r.series === "DPP" && r.opensAt!.getTime() > Date.now() + 40 * 86400_000).at(-1)!, act = (b: object) => admin.req("POST", "/api/admin/timetable", { id: p.id, ...b });
    try {
      const early = await A.req("GET", `/papers/${p.id}`); expect(early.status >= 300 && early.status < 400, `student opened a coming paper: ${early.status}`); must(await start(A, {}, p.id), 403, "early start");
      expect((await admin.req("GET", `/papers/${p.id}`)).status === 200, "admin preview"); const items = await db.mockExamQuestion.findMany({ where: { mockExamId: p.id } }); expect(items.length === 12, `preview filled ${items.length}`);
      must(await act({ action: "swap", questionId: items[0].questionId }), 200, "swap"); const after = await db.mockExamQuestion.findMany({ where: { mockExamId: p.id } }); expect(after.length === 12 && !after.some((i) => i.questionId === items[0].questionId), "question not changed");
      must(await act({ action: "hold" }), 200, "hold"); expect((await A.req("GET", `/papers/${p.id}`)).status === 404, "held paper seen");
      must(await act({ action: "time", opensAt: p.opensAt!.toISOString(), closesAt: p.opensAt!.toISOString() }), 400, "impossible time"); must(await act({ action: "on-time" }), 200, "on time");
      must(await act({ action: "publish-now" }), 200, "publish now"); const live = await db.mockExam.findUniqueOrThrow({ where: { id: p.id } }); expect(live.opensAt! <= new Date() && live.closesAt!.getTime() - live.opensAt!.getTime() === p.closesAt!.getTime() - p.opensAt!.getTime(), "open time wrong");
      const page = String((await A.req("GET", `/papers/${p.id}?answers=1`)).body); expect(page.includes("JEE EDGE 100") && page.includes("/brand/seal.webp"), "paper format"); expect(!page.includes("Answers and solutions") && !page.includes("Change question"), "answers shown before the test");
      const at = must(await start(A, {}, p.id), 200, "start").attemptId; must(await act({ action: "swap", questionId: after[1].questionId }), 409, "swap after a start"); must(await A.req("POST", `/api/exams/${at}/submit`, {}), 200, "submit");
      expect(String((await A.req("GET", `/papers/${p.id}?answers=1`)).body).includes("Answers and solutions"), "answers missing after the test");
      const sunday = soon.find((r) => r.series === "WEEKLY" && r.opensAt! > new Date()); if (sunday) expect((await A.req("GET", `/papers/${sunday.id}`)).status !== 200, "weekly paper open early");
    } finally {
      await db.mockAttempt.deleteMany({ where: { mockExamId: p.id, userId: ids.a } }); await db.mockExamQuestion.deleteMany({ where: { mockExamId: p.id } });
      await db.mockExam.update({ where: { id: p.id }, data: { opensAt: p.opensAt, closesAt: p.closesAt, publishStatus: p.publishStatus } }); await db.auditLog.deleteMany({ where: { target: p.id } });
    }
    return `${slots.length} papers, ${soon.length} filled`;
  });
  await check("the library is fully checked, and secrets are not in the browser code", async () => {
    const open = (await Promise.all([db.question.count({ where: { id: { startsWith: "seed-" }, reviewStatus: { not: "VERIFIED" } } }), db.note.count({ where: { reviewStatus: { not: "VERIFIED" } } }), db.formula.count({ where: { reviewStatus: { not: "VERIFIED" } } })])).reduce((a, b) => a + b); expect(open === 0, `${open} items waiting`);
    const html = String((await A.req("GET", "/dashboard")).body), files = [...new Set([...html.matchAll(/\/_next\/static\/[^"\\]+\.js/g)].map((m) => m[0]))]; for (const f of files) { const js = await (await fetch(BASE + f)).text(); expect(!/sk-ant-|ANTHROPIC_API_KEY|GEMINI_API_KEY|x-goog-api-key|AQ\.[\w-]{30,}|DATABASE_URL|SEED_ADMIN/.test(js), `secret name in ${f}`); } return `${files.length} scripts read`;
  });
}

async function clean() {
  const mocks = (await db.mockExam.findMany({ where: { title: { startsWith: "P-TEST " } }, select: { id: true } })).map((m) => m.id), users = { email: { startsWith: "p-", endsWith: "@test.local" } };
  await db.auditLog.deleteMany({ where: { OR: [{ detail: { contains: `P-TEST ${tag}` } }, { detail: "Test reason" }, { action: { startsWith: "community." }, detail: "", createdAt: { gte: new Date(parseInt(tag, 36)) } }] } });
  await db.question.deleteMany({ where: { statement: { startsWith: "P-TEST " } } }); await db.announcement.deleteMany({ where: { title: { startsWith: "P-TEST " } } });
  await db.user.deleteMany({ where: users }); await db.mockExam.deleteMany({ where: { id: { in: mocks } } });
}
main().catch((e) => { console.error(e); results.push({ name: "setup", ok: false }); }).finally(async () => {
  await clean(); await db.$disconnect(); const bad = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - bad}/${results.length} platform checks passed.`); process.exit(bad ? 1 : 0);
});
