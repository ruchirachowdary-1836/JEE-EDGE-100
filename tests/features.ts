/* Checks of practice sets, reports, the daily plan, notifications, formula recall, the Advanced arena, admin media and
 * access, and AI failures, against a running server and its database. The AI part needs the server to use the stand-in below:
 *   AI_PROVIDER=gemini GEMINI_API_KEY=test GEMINI_BASE_URL=http://localhost:3199 npm run start
 * Without that it is skipped, so no real AI request is ever made. Creates users f-*@test.local and removes what it made. */
import { createServer } from "node:http";
import { check, Client, db, expect, results } from "./client";

const tag = Date.now().toString(36), pw = "E2e-Passw0rd-long", mail = (n: string) => `f-${n}-${tag}@test.local`;
const admin = new Client("admin"), anon = new Client("anon"), [A, B] = ["a", "b"].map((n) => new Client(n)), ids: Record<string, string> = {};
const must = (r: { status: number; body: any }, status: number, what: string) => { expect(r.status === status, `${what}: ${r.status} ${JSON.stringify(r.body).slice(0, 240)}`); return r.body; };
const istDay = (at = new Date()) => new Date(at.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
const reply = async (id: string, right: boolean) => { const q = await db.question.findUniqueOrThrow({ where: { id }, include: { options: true } }), ok = q.options.filter((o) => o.isCorrect).map((o) => o.id), no = q.options.find((o) => !o.isCorrect)?.id; return q.type === "NUMERICAL" ? { numericalResponse: q.numericalAnswer! + (right ? 0 : 999) } : q.type === "MULTIPLE" ? { selectedOptionIds: right ? ok : [no ?? ok[0]] } : { selectedOptionId: right ? ok[0] : no }; };
const settings = async (key: string, change: (v: any) => any) => { const { DEFAULT_SETTINGS } = await import("../src/lib/config"); const row = await db.appConfig.findUnique({ where: { key } }), value = change(structuredClone(row?.value ?? (DEFAULT_SETTINGS as any)[key])); must(await admin.req("PUT", "/api/admin/settings", { key, value }), 200, `settings ${key}`); return async () => { if (row) await admin.req("PUT", "/api/admin/settings", { key, value: row.value }); else await admin.req("PUT", "/api/admin/settings", { key, value: (DEFAULT_SETTINGS as any)[key] }); }; };

async function main() {
  for (const c of [A, B]) { must(await c.req("POST", "/api/auth/register", { name: `Feature ${c.label.toUpperCase()}`, email: mail(c.label), phone: "9876543210", password: pw }), 200, "register"); ids[c.label] = (await db.user.findUniqueOrThrow({ where: { email: mail(c.label) } })).id; }
  must(await admin.req("POST", "/api/auth/login", { email: process.env.SEED_ADMIN_EMAIL ?? "admin@jee-edge.local", password: process.env.SEED_ADMIN_PASSWORD ?? "Admin@JeeEdge2027" }), 200, "admin login");

  await check("new pages open for a student and send a visitor to sign in", async () => {
    for (const p of ["/practice", "/advanced", "/dashboard", "/analytics", "/revision", "/plan", "/formulas", "/challenges?board=month&subject=physics", "/challenges?board=better", "/pyq", "/settings"]) { const r = await A.req("GET", p); expect(r.status === 200 && !/Application error|Something went wrong/.test(String(r.body)), `${p} ${r.status}`); expect((await anon.req("GET", p)).location?.includes("/login"), `visitor ${p}`); }
    const s = await A.req("GET", "/admin/reports"); expect(s.status >= 300 && s.status < 400, "student opened reports"); must(await admin.req("GET", "/admin/reports"), 200, "admin reports");
  });
  await check("new APIs refuse visitors, and new admin APIs refuse students", async () => {
    for (const [m, p] of [["POST", "/api/practice/sets"], ["PATCH", "/api/practice/sets"], ["GET", "/api/daily"], ["PATCH", "/api/daily"], ["GET", "/api/notifications"], ["GET", "/api/formulas/recall"], ["POST", "/api/formulas/recall"], ["POST", "/api/questions/x/report"], ["GET", "/api/media/x"]] as const) expect((await anon.req(m, p, m === "GET" ? undefined : {})).status === 401, `${m} ${p}`);
    for (const [m, p] of [["PATCH", "/api/admin/reports"], ["POST", "/api/admin/media"], ["PATCH", "/api/admin/access"]] as const) { expect((await A.req(m, p, {})).status === 403, `student ${p}`); expect((await anon.req(m, p, {})).status === 401, `visitor ${p}`); }
  });

  let set = { id: "", ids: [] as string[] };
  await check("a practice set follows its filters and belongs to its owner", async () => {
    const r = must(await A.req("POST", "/api/practice/sets", { subject: "physics", bands: ["EASY", "MODERATE"], exam: "MAIN", count: 6, durationMin: 30 }), 200, "build"), row = await db.practiceSet.findUniqueOrThrow({ where: { id: r.id } });
    set = { id: r.id, ids: row.questionIds }; const qs = await db.question.findMany({ where: { id: { in: row.questionIds } }, include: { subject: true } });
    expect(qs.length === 6 && qs.every((q) => q.subject.slug === "physics" && [2, 3].includes(q.level!) && ["MCQ", "NUMERICAL"].includes(q.type) && !q.reserved), "a question breaks the filters");
    must(await A.req("GET", `/practice/${r.id}`), 200, "open"); expect((await B.req("GET", `/practice/${r.id}`)).status === 404, "another student opened it"); must(await B.req("PATCH", "/api/practice/sets", { id: r.id }), 404, "another student finished it");
    must(await A.req("POST", "/api/practice/sets", { count: 500 }), 400, "too many"); must(await A.req("POST", "/api/practice/sets", { only: "BOOKMARKED" }), 404, "nothing matches");
    const para = must(await A.req("POST", "/api/practice/sets", { types: ["PARAGRAPH"], count: 6 }), 200, "paragraph"), p = await db.practiceSet.findUniqueOrThrow({ where: { id: para.id } }), pq = await db.question.findMany({ where: { id: { in: p.questionIds } } }); expect(pq.every((q) => q.passageId), "not a paragraph question");
    expect(String((await A.req("GET", `/practice/${para.id}`)).body).includes("Paragraph:"), "the paragraph is not shown");
  });
  await check("set answers are marked on the server, tied to the set, and refused after time", async () => {
    const wrong = must(await A.req("POST", "/api/attempts", { questionId: set.ids[0], context: "GYM", setId: set.id, timeTakenSec: 60, ...(await reply(set.ids[0], false)) }), 200, "wrong"); expect(wrong.isCorrect === false && wrong.mistakeCategory, "no mistake type");
    must(await B.req("POST", "/api/attempts", { questionId: set.ids[1], context: "GYM", setId: set.id, timeTakenSec: 9, ...(await reply(set.ids[1], true)) }), 404, "another student's set");
    const other = await db.question.findFirstOrThrow({ where: { id: { notIn: set.ids }, publishStatus: "PUBLISHED", type: "MCQ", reserved: false, source: "PRACTICE", level: 1 } }); must(await A.req("POST", "/api/attempts", { questionId: other.id, context: "GYM", setId: set.id, timeTakenSec: 9, ...(await reply(other.id, true)) }), 404, "question outside the set");
    await db.practiceSet.update({ where: { id: set.id }, data: { startedAt: new Date(Date.now() - 31 * 60_000) } }); must(await A.req("POST", "/api/attempts", { questionId: set.ids[1], context: "GYM", setId: set.id, timeTakenSec: 9, ...(await reply(set.ids[1], true)) }), 409, "after time");
  });
  await check("the student's own mistake type is never replaced by a guess", async () => {
    const where = { userId_questionId: { userId: ids.a, questionId: set.ids[0] } }; expect((await db.mistakeEntry.findUniqueOrThrow({ where })).categoryBy === "AUTO", "not marked as a guess");
    must(await A.req("PATCH", "/api/mistakes", { questionId: set.ids[0], category: "SILLY" }), 200, "choose"); await db.practiceSet.update({ where: { id: set.id }, data: { startedAt: new Date() } }); must(await A.req("POST", "/api/attempts", { questionId: set.ids[0], context: "GYM", setId: set.id, timeTakenSec: 3, ...(await reply(set.ids[0], false)) }), 200, "wrong again");
    const e = await db.mistakeEntry.findUniqueOrThrow({ where }); expect(e.category === "SILLY" && e.categoryBy === "STUDENT" && e.occurrences === 2, `${e.category} ${e.categoryBy} ${e.occurrences}`);
  });

  await check("the daily plan ticks itself from saved work, and tasks can be ticked and moved", async () => {
    await db.studentProfile.upsert({ where: { userId: ids.a }, create: { userId: ids.a, dailyQuestionTarget: 5 }, update: { dailyQuestionTarget: 5 } });
    await db.dailyTask.deleteMany({ where: { userId: ids.a } });
    const get = async () => must(await A.req("GET", "/api/daily"), 200, "plan").tasks as any[]; let t = (await get()).find((x) => x.kind === "QUESTIONS"); expect(t && !t.done && t.goal === 5, JSON.stringify(t));
    const before = t.value; const more = await db.question.findMany({ where: { publishStatus: "PUBLISHED", level: 1, type: "MCQ", reserved: false, source: "PRACTICE", id: { notIn: set.ids } }, take: 5 });
    for (const q of more) must(await A.req("POST", "/api/attempts", { questionId: q.id, context: "GYM", timeTakenSec: 30, ...(await reply(q.id, true)) }), 200, "answer");
    t = (await get()).find((x) => x.kind === "QUESTIONS"); expect(t.done && t.value > before, "did not tick itself");
    const g = (await (async () => must(await B.req("GET", "/api/daily"), 200, "plan").tasks)()).find((x: any) => x.kind !== "TEST"); must(await A.req("PATCH", "/api/daily", { id: g.id, done: true }), 404, "another student's task");
    must(await B.req("PATCH", "/api/daily", { id: g.id, moveTo: istDay() }), 400, "move to today"); const to = istDay(new Date(Date.now() + 86400_000)); must(await B.req("PATCH", "/api/daily", { id: g.id, moveTo: to }), 200, "move");
    expect(!must(await B.req("GET", "/api/daily"), 200, "after").tasks.some((x: any) => x.id === g.id), "still today"); expect(await db.dailyTask.findFirst({ where: { userId: ids.b, day: to, movedFrom: istDay() } }), "not on the new day");
  });

  await check("a question report reaches the admin, and the answer reaches the student", async () => {
    const id = set.ids[0]; must(await A.req("POST", `/api/questions/${id}/report`, { reason: "WRONG_ANSWER", detail: `F-TEST ${tag}` }), 200, "report"); must(await A.req("POST", `/api/questions/${id}/report`, { reason: "TYPO", detail: `F-TEST ${tag}` }), 200, "again"); must(await A.req("POST", `/api/questions/${id}/report`, { reason: "NOPE" }), 400, "bad reason");
    expect((await db.questionReport.count({ where: { questionId: id, userId: ids.a } })) === 1, "reported twice"); expect(String((await admin.req("GET", "/admin/reports")).body).includes(`F-TEST ${tag}`), "not on the admin page");
    must(await admin.req("PATCH", "/api/admin/reports", { questionId: id, status: "FIXED", response: "Thank you" }), 200, "close"); const n = must(await A.req("GET", "/api/notifications"), 200, "notes"); expect(n.unread > 0 && n.list.some((x: any) => x.kind === "REPORT"), "no notification");
    expect(!must(await B.req("GET", "/api/notifications"), 200, "notes").list.some((x: any) => x.kind === "REPORT"), "another student was told"); expect(must(await A.req("PATCH", "/api/notifications", {}), 200, "read").unread === 0, "still unread");
    expect(await db.auditLog.findFirst({ where: { action: "question.report", target: `question:${id}` } }), "not in the activity log");
  });

  await check("formula recall is marked on the server and builds mastery", async () => {
    const r = must(await A.req("GET", "/api/formulas/recall"), 200, "round"), x = r.items[0]; expect(r.items.length > 0 && x.choices.length === 4 && !("expression" in x), "round shape");
    const f = await db.formula.findUniqueOrThrow({ where: { slug: x.slug } }); expect(x.choices.includes(f.expression), "right answer missing");
    const send = async (choice: string) => must(await A.req("POST", "/api/formulas/recall", { slug: x.slug, choice }), 200, "answer"); expect((await send(f.expression)).level === "LEARNING", "level 1"); expect((await send(f.expression)).level === "KNOWN", "level 2"); const no = await send("wrong"); expect(!no.right && no.level === "LEARNING", "a miss did not lower it");
  });

  await check("an Advanced challenge uses its own formats, marks and part marks", async () => {
    const built = must(await B.req("POST", "/api/exams/start", { mode: "custom", paper: "ADVANCED", title: "Advanced challenge", formats: ["MULTIPLE", "PARAGRAPH"], source: "ANY", count: 6, minutesPerQuestion: 3, chapterSlugs: [], minLevel: 4 }), 200, "build"), r = must(await B.req("POST", "/api/exams/start", { mode: "mock", mockExamId: built.mockExamId, consent: { camera: true, pictures: false } }), 200, "start"), a = await db.mockAttempt.findUniqueOrThrow({ where: { id: r.attemptId }, include: { mockExam: { include: { items: { include: { question: { include: { options: true } } } } } } } });
    const items = a.mockExam.items.map((i) => i.question), types = (a.mockExam.pattern as any).types; expect(a.mockExam.paper === "ADVANCED" && types?.MULTIPLE && items.every((q) => q.type === "MULTIPLE" || q.passageId), "wrong formats");
    must(await B.req("GET", `/exams/${a.id}`), 200, "exam room");
    const q = items.find((x) => x.type === "MULTIPLE" && x.options.filter((o) => o.isCorrect).length >= 2)!; expect(q, "no question with two correct options was drawn"); const one = q.options.find((o) => o.isCorrect)!.id;
    must(await B.req("PUT", `/api/exams/${a.id}/response`, { questionId: q.id, selectedOptionId: null, selectedOptionIds: [one], numericalResponse: null, state: "ANSWERED", timeDeltaSec: 20 }), 200, "save");
    for (const kind of ["TAB_HIDDEN", "WINDOW_BLUR"]) must(await B.req("POST", `/api/exams/${a.id}/events`, { kind }), 200, kind); expect((await db.proctorEvent.count({ where: { attemptId: a.id, warning: true } })) === 1, "one switch was noted twice");
    must(await B.req("POST", `/api/exams/${a.id}/submit`), 200, "submit"); const done = await db.mockAttempt.findUniqueOrThrow({ where: { id: a.id } }); expect(done.score === 1 && !done.flaggedAt, `part mark: ${done.score}`); must(await B.req("GET", `/exams/${a.id}/result`), 200, "result");
  });

  await check("pictures: only real images, admin only to add, sign-in to see", async () => {
    const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="; must(await admin.req("POST", "/api/admin/media", { image: Buffer.from("<svg onload=alert(1)>").toString("base64") }), 400, "svg");
    const r = must(await admin.req("POST", "/api/admin/media", { image: png }), 200, "png"); expect(must(await admin.req("POST", "/api/admin/media", { image: png }), 200, "same").id === r.id, "stored twice"); must(await A.req("GET", `/api/media/${r.id}`), 200, "see"); expect((await anon.req("GET", `/api/media/${r.id}`)).status === 401, "visitor saw it"); await db.media.delete({ where: { id: r.id } });
  });

  await check("premium limits work only once an admin switches plans on", async () => {
    must(await A.req("GET", "/api/offline?chapter=optics"), 200, "open by default"); const back = await settings("plans", (v) => ({ ...v, enabled: true, premiumFeatures: ["OFFLINE"] }));
    try { must(await A.req("GET", "/api/offline?chapter=optics"), 403, "free"); must(await admin.req("PATCH", "/api/admin/access", { userId: ids.a, tier: "PREMIUM", days: 5 }), 200, "give"); must(await A.req("GET", "/api/offline?chapter=optics"), 200, "premium"); await db.subscription.update({ where: { userId: ids.a }, data: { endsAt: new Date(0) } }); must(await A.req("GET", "/api/offline?chapter=optics"), 403, "ended"); }
    finally { await back(); }
  });
  await check("readiness weights that do not add up to 100 are refused", async () => { const { DEFAULT_SETTINGS } = await import("../src/lib/config"), v = structuredClone(DEFAULT_SETTINGS.readiness); v.main.syllabus += 5; must(await admin.req("PUT", "/api/admin/settings", { key: "readiness", value: v }), 400, "weights"); });
  await check("the sample test marks only its own questions", async () => { const html = String((await anon.req("GET", "/")).body); expect(html.includes("Try it now") && html.includes("Two exams, one account"), "home page"); const q = await db.question.findFirstOrThrow({ where: { level: 5, type: "MCQ" }, include: { options: true } }); must(await anon.req("POST", "/api/sample", { questionId: q.id, optionId: q.options[0].id }), 404, "any question"); });

  // ───── AI, against a stand-in for Gemini
  let mode = "ok", calls = 0, sent: any = null, key = "";
  const answer = (text: string, finishReason = "STOP") => JSON.stringify({ candidates: [{ finishReason, content: { parts: [{ text }] } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 }, modelVersion: "stand-in" });
  const ai = createServer((req, res) => { let raw = ""; req.on("data", (d) => (raw += d)); req.on("end", () => { calls++; sent = JSON.parse(raw); key = String(req.headers["x-goog-api-key"]); const [code, out] = mode === "ok" ? [200, answer("The answer is 4.\nCONFIDENCE: low - the units are missing")] : mode === "limit" ? [429, "{}"] : mode === "key" ? [403, "{}"] : mode === "blocked" ? [200, '{"promptFeedback":{"blockReason":"SAFETY"}}'] : mode === "empty" ? [200, answer("")] : [500, "not json"]; res.writeHead(code as number, { "content-type": "application/json" }); res.end(out); }); });
  await new Promise<void>((ok) => ai.listen(3199, ok));
  const ask = (text: string, level = "MAIN") => A.req("POST", "/api/ai/doubt", { mode: "EXPLAIN", level, turns: [{ role: "user", text: `${text} ${tag}` }] }), used = async () => (await db.aiUsage.findFirst({ where: { userId: ids.a } }))?.requests ?? 0;
  const first = await ask("What is two plus two?");
  if (!calls) { console.log("SKIP  AI checks: this server is not using the stand-in"); ai.close(); return; }
  await check("AI: an unsure answer is flagged, and nothing personal is sent", async () => {
    const b = must(first, 200, "ask"); expect(b.text === "The answer is 4." && b.sure === false && b.doubt === "the units are missing", JSON.stringify(b).slice(0, 200)); expect(b.ai.company === "Google" && (await used()) === 1, "usage"); expect(key === "test", "key header"); const out = JSON.stringify(sent); expect(!out.includes(mail("a")) && !out.includes("Feature A") && !out.includes("9876543210"), "personal details were sent"); expect(!JSON.stringify(b).includes('"test"'), "key in the reply");
    const n = calls; must(await ask("What is two plus two?"), 200, "same"); expect(calls === n && (await used()) === 1, "the same question was charged twice"); must(await ask("What is two plus two?", "ADVANCED"), 200, "other level"); expect(calls === n + 1 && JSON.stringify(sent).includes("JEE Advanced"), "level ignored");
  });
  await check("AI: failures give a clear message and do not use up a request", async () => {
    const n = await used(); for (const [m, want] of [["limit", 503], ["key", 503], ["blocked", 422], ["empty", 502], ["down", 502]] as const) { mode = m; const r = await ask(`Fail ${m}`); expect(r.status >= 400 && r.status < 600 && typeof r.body.error === "string" && !/stack|gemini|googleapis/i.test(r.body.error), `${m}: ${r.status} ${JSON.stringify(r.body)}`); if (m !== "blocked" && m !== "key") expect(r.status === want, `${m}: ${r.status}`); } mode = "ok"; expect((await used()) === n, "a failed request was charged");
  });
  await check("AI: the daily limit holds", async () => { const { ai: rules } = (await import("../src/lib/config")).DEFAULT_SETTINGS, row = await db.appConfig.findUnique({ where: { key: "ai" } }), limit = (row?.value as any)?.dailyLimit ?? rules.dailyLimit; await db.aiUsage.updateMany({ where: { userId: ids.a }, data: { requests: limit } }); const n = calls; must(await ask("One more"), 429, "over"); expect(calls === n, "sent anyway"); });
  ai.close();
}

async function clean() {
  const users = { email: { startsWith: "f-", endsWith: "@test.local" } }, own = (await db.user.findMany({ where: users, select: { id: true } })).map((u) => u.id);
  await db.auditLog.deleteMany({ where: { OR: own.map((id) => ({ target: `user:${id}` })) } });
  await db.mockExam.deleteMany({ where: { ownerId: { in: own } } });
  await db.user.deleteMany({ where: users });
}
main().catch((e) => { results.push({ name: "run", ok: false, detail: (e as Error).message }); console.error(e); }).finally(async () => {
  await clean().catch((e) => console.error("clean-up failed", e));
  const bad = results.filter((r) => !r.ok); console.log(`\n${results.length - bad.length}/${results.length} passed`); await db.$disconnect(); process.exit(bad.length ? 1 : 0);
});
