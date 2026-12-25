/* End-to-end checks against a running server (default http://localhost:3100) and its database.
 * Run: npm run build && npm run start   (in another terminal), then npm run test:e2e
 * Creates throwaway users e2e-*@test.local and deletes them at the end. */
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.E2E_BASE ?? "http://localhost:3100";
const db = new PrismaClient();
const results: { name: string; ok: boolean; detail?: string }[] = [];

async function check(name: string, fn: () => Promise<void | string>) {
  try {
    const d = await fn();
    results.push({ name, ok: true, detail: d || undefined });
    console.log(`PASS  ${name}${d ? ` — ${d}` : ""}`);
  } catch (e) {
    results.push({ name, ok: false, detail: (e as Error).message });
    console.log(`FAIL  ${name} — ${(e as Error).message}`);
  }
}
function expect(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

class Client {
  cookie = "";
  constructor(public label: string) {}
  async req(method: string, path: string, json?: unknown, headers: Record<string, string> = {}) {
    const res = await fetch(BASE + path, {
      method, redirect: "manual",
      headers: { ...(json !== undefined ? { "content-type": "application/json" } : {}), ...(this.cookie ? { cookie: this.cookie } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : undefined,
    });
    const set = res.headers.getSetCookie?.() ?? [];
    for (const c of set) if (c.startsWith("jee_session=")) this.cookie = c.split(";")[0];
    const text = await res.text();
    let body: any = text;
    try { body = JSON.parse(text); } catch { /* html */ }
    return { status: res.status, body, location: res.headers.get("location") };
  }
}

const DAY = 86400_000;
const approxDays = (d: Date | string | null | undefined) => (d ? Math.round((new Date(d).getTime() - Date.now()) / DAY) : NaN);

async function main() {
  // wait for the server
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(BASE + "/login")).ok) break; } catch { /* not up */ }
    await new Promise((r) => setTimeout(r, 1000));
  }
  const tag = Date.now().toString(36);
  const A = new Client("A"), B = new Client("B"), anon = new Client("anon");
  const pw = "E2e-Passw0rd-long";

  await check("register two students", async () => {
    for (const [c, n] of [[A, "a"], [B, "b"]] as const) {
      const r = await c.req("POST", "/api/auth/register", { name: `E2E ${n}`, email: `e2e-${n}-${tag}@test.local`, phone: "98765 43210", password: pw });
      expect(r.status === 200, `register ${n}: ${r.status} ${JSON.stringify(r.body)}`);
      expect(c.cookie, "no session cookie set");
    }
  });
  await check("student saves phone, class, school, city and state; blank or bad phone is refused", async () => {
    const prof = await db.studentProfile.findFirstOrThrow({ where: { user: { email: `e2e-a-${tag}@test.local` } } });
    const base = { name: "E2E a", examDate: prof.examDate!.toISOString().slice(0, 10), dailyHours: 6, dailyQuestionTarget: 60 };
    const more = { className: "Class 12", school: "E2E School", city: "Hyderabad", state: "Telangana" };
    const ok = await A.req("PATCH", "/api/profile", { ...base, ...more, phone: "91234 56789" });
    expect(ok.status === 200, `save: ${ok.status} ${JSON.stringify(ok.body)}`);
    for (const phone of ["", "123"]) expect((await A.req("PATCH", "/api/profile", { ...base, phone })).status === 400, `phone "${phone}" accepted`);
    const u = await db.user.findUniqueOrThrow({ where: { email: `e2e-a-${tag}@test.local` } });
    expect(u.phone === "+919123456789" && Object.entries(more).every(([k, v]) => u[k as keyof typeof more] === v), "details not stored");
    const html = (await A.req("GET", "/settings")).body as string;
    expect(html.includes("E2E School") && html.includes("Hyderabad"), "settings page does not show the saved details");
  });

  await check("duplicate registration is rejected", async () => {
    const r = await anon.req("POST", "/api/auth/register", { name: "Dup", email: `e2e-a-${tag}@test.local`, phone: "9876543210", password: pw });
    expect(r.status >= 400 && r.status < 500, `got ${r.status}`);
  });
  await check("session cookie is HttpOnly, SameSite=Lax; DB stores only a hash", async () => {
    const res = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: `e2e-a-${tag}@test.local`, password: pw }) });
    const c = res.headers.getSetCookie().find((x) => x.startsWith("jee_session="))!;
    expect(/HttpOnly/i.test(c) && /SameSite=Lax/i.test(c), c);
    const token = c.split(";")[0].split("=")[1];
    const raw = await db.session.findUnique({ where: { id: token } });
    expect(!raw, "raw token found in DB");
  });
  await check("unauthenticated API calls get 401, pages redirect to /login", async () => {
    const r = await anon.req("POST", "/api/attempts", { questionId: "x", context: "GYM", timeTakenSec: 1 });
    expect(r.status === 401, `api ${r.status}`);
    const p = await anon.req("GET", "/dashboard");
    expect(p.status >= 300 && p.status < 400 && (p.location ?? "").includes("/login"), `page ${p.status} ${p.location}`);
  });
  await check("wrong password: generic 401, then 429 after 10 failures", async () => {
    const email = `e2e-nobody-${tag}@test.local`;
    const codes: number[] = [];
    for (let i = 0; i < 11; i++) codes.push((await anon.req("POST", "/api/auth/login", { email, password: "wrong" })).status);
    expect(codes.slice(0, 10).every((c) => c === 401), codes.join(","));
    expect(codes[10] === 429, `11th attempt gave ${codes[10]}`);
    return codes.join(",");
  });
  await check("cross-site POST (foreign Origin) is blocked with 403", async () => {
    const topic = await db.topic.findFirstOrThrow();
    const r = await A.req("POST", "/api/highlights", { topicId: topic.id, sectionKey: "summary", text: "csrf test" }, { origin: "https://evil.example" });
    expect(r.status === 403, `got ${r.status}`);
    const ok = await A.req("POST", "/api/highlights", { topicId: topic.id, sectionKey: "summary", text: "same-site test" }, { origin: BASE });
    expect(ok.status === 200, `same-origin got ${ok.status}`);
  });
  await check("student cannot use admin APIs or pages", async () => {
    for (const [m, p] of [["PUT", "/api/admin/questions"], ["POST", "/api/admin/questions"], ["PUT", "/api/admin/settings"], ["POST", "/api/admin/review"], ["PUT", "/api/admin/content"], ["POST", "/api/admin/mocks"], ["DELETE", "/api/admin/mocks?id=x"], ["PUT", "/api/admin/syllabus"], ["DELETE", "/api/admin/questions?id=x"]] as const) {
      const r = await A.req(m, p, m === "DELETE" ? undefined : {});
      expect(r.status === 403, `${m} ${p} → ${r.status}`);
    }
    const page = await A.req("GET", "/admin");
    expect(page.status !== 200 || !String(page.body).includes("Content CMS"), `admin page ${page.status}`);
  });

  // ---- Gym locks and analytics
  const topic = await db.topic.findFirstOrThrow({ where: { questions: { some: { level: 1, source: "PRACTICE" } } }, include: { questions: { where: { source: "PRACTICE", publishStatus: "PUBLISHED" }, include: { options: true } } } });
  const l1 = topic.questions.filter((q) => q.level === 1);
  const l3 = topic.questions.find((q) => q.level === 3);
  const answer = (q: (typeof l1)[number], right: boolean) =>
    q.type === "MCQ" ? { selectedOptionId: q.options.find((o) => o.isCorrect === right)!.id } : { numericalResponse: right ? q.numericalAnswer! : q.numericalAnswer! + 1000 };

  await check("Gym level 3 is locked server-side for a new student", async () => {
    expect(l3, "topic has no level-3 question");
    const r = await A.req("POST", "/api/attempts", { questionId: l3!.id, context: "GYM", timeTakenSec: 30, ...answer(l3!, true) });
    expect(r.status === 403, `got ${r.status}`);
  });
  let gymCorrect = 0, gymTotal = 0;
  await check("Gym attempts are scored, wrong ones go to the mistake notebook due in 1 day", async () => {
    for (const [i, q] of l1.entries()) {
      const right = i !== 0;
      const r = await A.req("POST", "/api/attempts", { questionId: q.id, context: "GYM", timeTakenSec: 40, ...answer(q, right) });
      expect(r.status === 200, `attempt ${r.status} ${JSON.stringify(r.body)}`);
      expect(r.body.isCorrect === right, `isCorrect ${r.body.isCorrect} expected ${right}`);
      expect(typeof r.body.solution === "string" && r.body.solution.length > 0, "no solution revealed");
      gymTotal++; if (right) gymCorrect++;
    }
    const u = await db.user.findFirstOrThrow({ where: { email: `e2e-a-${tag}@test.local` } });
    const m = await db.mistakeEntry.findUnique({ where: { userId_questionId: { userId: u.id, questionId: l1[0].id } } });
    expect(m && !m.resolved && approxDays(m.nextReviewAt) === 1, `mistake ${JSON.stringify(m)}`);
    return `${l1.length} level-1 questions, ${gymCorrect} correct`;
  });
  await check("an option id from a different question is rejected", async () => {
    const mcqs = l1.filter((q) => q.type === "MCQ");
    const other = await db.questionOption.findFirstOrThrow({ where: { questionId: { not: mcqs[0].id } } });
    const r = await A.req("POST", "/api/attempts", { questionId: mcqs[0].id, context: "GYM", timeTakenSec: 5, selectedOptionId: other.id });
    expect(r.status === 400, `got ${r.status}`);
  });

  await check("JEE Advanced formats: multiple-correct gives +4 / partial / −2; matching gives +3 / −1", async () => {
    const multi = await db.question.findFirstOrThrow({
      where: { type: "MULTIPLE", publishStatus: "PUBLISHED" }, include: { options: true },
      orderBy: { id: "asc" },
    });
    const correct = multi.options.filter((o) => o.isCorrect).map((o) => o.id);
    const wrong = multi.options.filter((o) => !o.isCorrect).map((o) => o.id);
    expect(correct.length >= 2 && wrong.length >= 1, `need ≥2 correct and ≥1 wrong in ${multi.id}`);
    const send = (ids: string[]) => B.req("POST", "/api/attempts", { questionId: multi.id, context: "PYQ", timeTakenSec: 30, selectedOptionIds: ids });
    const full = await send(correct);
    expect(full.status === 200 && full.body.isCorrect === true && full.body.marks === 4, `full ${JSON.stringify(full.body)}`);
    const part = await send(correct.slice(0, 1));
    expect(part.status === 200 && part.body.isCorrect === false && part.body.marks === 1, `partial ${JSON.stringify(part.body)}`);
    const bad = await send([correct[0], wrong[0]]);
    expect(bad.status === 200 && bad.body.isCorrect === false && bad.body.marks === -2, `wrong ${JSON.stringify(bad.body)}`);
    const stored = await db.attempt.findFirstOrThrow({ where: { questionId: multi.id }, orderBy: { createdAt: "desc" } });
    expect(stored.selectedOptionIds.length === 2 && stored.marks === -2, `stored ${JSON.stringify(stored)}`);

    const match = await db.question.findFirstOrThrow({ where: { type: "MATCH", publishStatus: "PUBLISHED" }, include: { options: true }, orderBy: { id: "asc" } });
    expect(match.matchLists !== null, "match lists stored");
    const ok = await B.req("POST", "/api/attempts", { questionId: match.id, context: "PYQ", timeTakenSec: 30, selectedOptionId: match.options.find((o) => o.isCorrect)!.id });
    const no = await B.req("POST", "/api/attempts", { questionId: match.id, context: "PYQ", timeTakenSec: 30, selectedOptionId: match.options.find((o) => !o.isCorrect)!.id });
    expect(ok.body.marks === 3 && no.body.marks === -1, `match ${ok.body.marks}/${no.body.marks}`);
    return `${multi.id}: +4, +1, −2; ${match.id}: +3, −1`;
  });

  // ---- Mistake notebook schedule
  await check("mistake re-attempt ladder: correct → +3 days; other student cannot touch it", async () => {
    const r = await A.req("PATCH", "/api/mistakes", { questionId: l1[0].id, review: "correct" });
    expect(r.status === 200 && approxDays(r.body.nextReviewAt) === 3, JSON.stringify(r.body));
    const b = await B.req("PATCH", "/api/mistakes", { questionId: l1[0].id, review: "correct" });
    expect(b.status === 404, `B got ${b.status}`);
  });

  // ---- Flashcards
  await check("formula flashcard 'Good' schedules the card 1 day out", async () => {
    const f = await db.formula.findFirstOrThrow({ where: { publishStatus: "PUBLISHED" } });
    const r = await A.req("POST", "/api/revision/review", { cardType: "FORMULA", itemId: f.slug, grade: 2 });
    expect(r.status === 200, `${r.status} ${JSON.stringify(r.body)}`);
    const u = await db.user.findFirstOrThrow({ where: { email: `e2e-a-${tag}@test.local` } });
    const card = await db.reviewCard.findFirstOrThrow({ where: { userId: u.id, itemId: f.slug } });
    expect(card.intervalDays === 1 && approxDays(card.dueAt) === 1, JSON.stringify(card));
  });

  // ---- Highlights IDOR
  await check("student B cannot delete student A's highlight", async () => {
    const t = await db.topic.findFirstOrThrow();
    const h = await A.req("POST", "/api/highlights", { topicId: t.id, sectionKey: "summary", text: "keep me" });
    expect(h.status === 200, `create ${h.status}`);
    const d = await B.req("DELETE", `/api/highlights?id=${h.body.id}`);
    expect(d.status === 200, `delete ${d.status}`);
    expect(await db.highlight.findUnique({ where: { id: h.body.id } }), "A's highlight was deleted by B");
  });

  // ---- Full mock
  let attemptId = "";
  const mockQs: { id: string; type: string; numericalAnswer: number | null; options: { id: string; isCorrect: boolean }[] }[] = [];
  await check("start the 75-question, 180-minute full mock", async () => {
    const r = await A.req("POST", "/api/exams/start", { mode: "mock", mockExamId: "seed-full-mock-1" });
    expect(r.status === 200, `${r.status} ${JSON.stringify(r.body)}`);
    attemptId = r.body.attemptId;
    const at = await db.mockAttempt.findUniqueOrThrow({ where: { id: attemptId }, include: { mockExam: { include: { items: { orderBy: { order: "asc" }, include: { question: { include: { options: true } } } } } } } });
    expect(at.mockExam.items.length === 75, `items ${at.mockExam.items.length}`);
    const mins = Math.round((at.endsAt.getTime() - at.startedAt.getTime()) / 60000);
    expect(mins === 180, `duration ${mins}`);
    const per = Object.entries(at.mockExam.items.reduce<Record<string, number>>((s, i) => ((s[i.section] = (s[i.section] ?? 0) + 1), s), {}));
    expect(per.every(([, n]) => n === 25), JSON.stringify(per));
    mockQs.push(...at.mockExam.items.map((i) => i.question));
    const again = await A.req("POST", "/api/exams/start", { mode: "mock", mockExamId: "seed-full-mock-1" });
    expect(again.body.attemptId === attemptId && again.body.resumed, "second start did not resume");
    return per.map(([s, n]) => `${s} ${n}`).join(", ");
  });
  await check("questions in a live mock cannot be practised for their solution", async () => {
    const r = await A.req("POST", "/api/attempts", { questionId: mockQs[0].id, context: "PYQ", timeTakenSec: 5, ...(mockQs[0].type === "MCQ" ? { selectedOptionId: mockQs[0].options[0].id } : { numericalResponse: 1 }) });
    expect(r.status === 409, `got ${r.status}`);
    const b = await B.req("POST", "/api/attempts", { questionId: mockQs[0].id, context: "PYQ", timeTakenSec: 5, ...(mockQs[0].type === "MCQ" ? { selectedOptionId: mockQs[0].options[0].id } : { numericalResponse: 1 }) });
    expect(b.status === 200, `other student blocked too: ${b.status}`);
  });
  // answer: 10 correct, 5 wrong, rest blank → 10×4 − 5×1 = 35
  const pickAnswer = (q: (typeof mockQs)[number], right: boolean) =>
    q.type === "MCQ" ? { selectedOptionId: q.options.find((o) => o.isCorrect === right)!.id, numericalResponse: null } : { selectedOptionId: null, numericalResponse: right ? q.numericalAnswer : (q.numericalAnswer ?? 0) + 999 };
  await check("save 15 responses; student B cannot write to or submit A's attempt", async () => {
    for (let i = 0; i < 15; i++) {
      const r = await A.req("PUT", `/api/exams/${attemptId}/response`, { questionId: mockQs[i].id, ...pickAnswer(mockQs[i], i < 10), state: "ANSWERED", timeDeltaSec: 60 });
      expect(r.status === 200, `save ${i}: ${r.status} ${JSON.stringify(r.body)}`);
    }
    const w = await B.req("PUT", `/api/exams/${attemptId}/response`, { questionId: mockQs[20].id, ...pickAnswer(mockQs[20], true), state: "ANSWERED", timeDeltaSec: 1 });
    expect(w.status === 404, `B write ${w.status}`);
    const s = await B.req("POST", `/api/exams/${attemptId}/submit`);
    expect(s.status === 404, `B submit ${s.status}`);
  });
  await check("re-seeding content mid-mock keeps option ids (saved answers stay valid)", async () => {
    const before = await db.questionOption.findMany({ where: { questionId: { in: mockQs.map((q) => q.id) } }, select: { id: true } });
    execSync("npx tsx prisma/seed.ts", { stdio: "pipe", env: { ...process.env } });
    const after = new Set((await db.questionOption.findMany({ where: { questionId: { in: mockQs.map((q) => q.id) } }, select: { id: true } })).map((o) => o.id));
    expect(before.length > 0 && before.every((o) => after.has(o.id)), `${before.filter((o) => !after.has(o.id)).length} option ids changed`);
    const stillLinked = await db.mockAttempt.findUnique({ where: { id: attemptId } });
    expect(stillLinked?.status === "IN_PROGRESS", "seed touched the live attempt");
    return `${before.length} options unchanged`;
  });
  await check("submit scores 10×(+4) + 5×(−1) + 60×0 = 35/300; double submit is idempotent", async () => {
    const r = await A.req("POST", `/api/exams/${attemptId}/submit`);
    expect(r.status === 200, `${r.status} ${JSON.stringify(r.body)}`);
    const at = await db.mockAttempt.findUniqueOrThrow({ where: { id: attemptId } });
    const s = at.summary as any;
    expect(at.status === "SUBMITTED" && at.score === 35 && s.max === 300 && s.correct === 10 && s.incorrect === 5 && s.unattempted === 60, JSON.stringify({ score: at.score, max: s.max, c: s.correct, i: s.incorrect, u: s.unattempted }));
    const again = await A.req("POST", `/api/exams/${attemptId}/submit`);
    const at2 = await db.mockAttempt.findUniqueOrThrow({ where: { id: attemptId } });
    expect(again.status < 500 && at2.score === 35, `second submit ${again.status}, score ${at2.score}`);
    const late = await A.req("PUT", `/api/exams/${attemptId}/response`, { questionId: mockQs[30].id, ...pickAnswer(mockQs[30], true), state: "ANSWERED", timeDeltaSec: 1 });
    expect(late.status === 409, `write after submit ${late.status}`);
  });
  await check("mock: wrong answers enter the mistake notebook, MOCK attempts are recorded", async () => {
    const u = await db.user.findFirstOrThrow({ where: { email: `e2e-a-${tag}@test.local` } });
    const entries = await db.mistakeEntry.count({ where: { userId: u.id, questionId: { in: mockQs.slice(10, 15).map((q) => q.id) } } });
    expect(entries === 5, `mistake entries ${entries}`);
    const mockAttempts = await db.attempt.count({ where: { userId: u.id, context: "MOCK" } });
    expect(mockAttempts === 15, `MOCK attempts ${mockAttempts}`);
    const after = await A.req("POST", "/api/attempts", { questionId: mockQs[0].id, context: "PYQ", timeTakenSec: 5, ...(mockQs[0].type === "MCQ" ? { selectedOptionId: mockQs[0].options[0].id } : { numericalResponse: 1 }) });
    expect(after.status === 200, `practice after submit ${after.status}`);
  });
  await check("analytics page shows the real attempt count and accuracy", async () => {
    const u = await db.user.findFirstOrThrow({ where: { email: `e2e-a-${tag}@test.local` } });
    const all = await db.attempt.findMany({ where: { userId: u.id } });
    const acc = Math.round((all.filter((a) => a.isCorrect).length / all.length) * 100);
    const p = await A.req("GET", "/analytics");
    const html = String(p.body).replace(/<!-- -->/g, "");
    expect(p.status === 200, `status ${p.status}`);
    expect(html.includes(`>${all.length}<`) && html.includes(`${acc}%`), `expected ${all.length} attempts and ${acc}% on the page`);
    expect(html.includes("35"), "mock score 35 not shown");
    return `${all.length} attempts, ${acc}% accuracy`;
  });

  // ---- Study plan
  let planId = "";
  await check("plan (2 h/day): no day over 120 min; B cannot tick A's tasks", async () => {
    const r = await A.req("POST", "/api/plan", { action: "generate", dailyHours: 2, completedChapterIds: [] });
    expect(r.status === 200, `${r.status} ${JSON.stringify(r.body)}`);
    planId = r.body.planId;
    const tasks = await db.planTask.findMany({ where: { planId } });
    const load: Record<number, number> = {};
    for (const t of tasks) load[t.day] = (load[t.day] ?? 0) + t.minutes;
    const worst = Math.max(...Object.values(load));
    expect(worst <= 120, `a day has ${worst} min`);
    const days = Math.max(...tasks.map((t) => t.day));
    expect(!tasks.some((t) => t.kind === "MOCK" && t.day > days - 2), "mock in last two days");
    const b = await B.req("PATCH", "/api/plan", { taskId: tasks[0].id, completed: true });
    expect(b.status === 404, `B toggle ${b.status}`);
    const a = await A.req("PATCH", "/api/plan", { taskId: tasks[0].id, completed: true });
    expect(a.status === 200, `A toggle ${a.status}`);
    return `${days} days, ${tasks.length} tasks, busiest day ${worst} min`;
  });
  await check("recover missed tasks: moves them forward without overfilling any day beyond 125%", async () => {
    const plan = await db.studyPlan.findUniqueOrThrow({ where: { id: planId } });
    await db.studyPlan.update({ where: { id: planId }, data: { startDate: new Date(plan.startDate.getTime() - 3 * DAY) } });
    const r = await A.req("POST", "/api/plan", { action: "recover" });
    expect(r.status === 200 && r.body.moved > 0, JSON.stringify(r.body));
    const tasks = await db.planTask.findMany({ where: { planId, completedAt: null } });
    const load: Record<number, number> = {};
    for (const t of tasks) if (t.kind !== "BUFFER" && t.day >= 4) load[t.day] = (load[t.day] ?? 0) + t.minutes;
    const worst = Math.max(...Object.values(load));
    expect(worst <= 150, `day load ${worst} > 150`);
    const stillMissed = tasks.filter((t) => t.day < 4 && t.kind !== "BUFFER").length;
    return `moved ${r.body.moved}, unplaced ${r.body.unplaced ?? 0}, left behind ${stillMissed}, busiest day ${worst} min`;
  });

  // ---- Pages render for a student
  await check("every student page returns 200 without a server error", async () => {
    const topicSlug = topic.slug;
    const ch = await db.chapter.findFirstOrThrow({ include: { subject: true } });
    const pages = ["/dashboard", "/syllabus", `/syllabus/${ch.subject.slug}`, `/chapter/${ch.slug}`, `/topic/${topicSlug}`, `/topic/${topicSlug}/sheet`, "/studio", "/formulas", "/pyq", "/gym", `/gym/${topicSlug}`, "/mistakes", "/exams", `/exams/${attemptId}/result`, "/plan", "/chemistry", "/revision", "/analytics", "/strategy", "/settings", `/q/${l1[0].id}`];
    const bad: string[] = [];
    for (const p of pages) {
      const r = await A.req("GET", p);
      if (r.status !== 200 || String(r.body).includes("Application error")) bad.push(`${p} → ${r.status}`);
    }
    expect(!bad.length, bad.join("; "));
    return `${pages.length} pages`;
  });

  await check("logout invalidates the session server-side", async () => {
    const saved = A.cookie;
    const r = await A.req("POST", "/api/auth/logout");
    expect(r.status === 200, `logout ${r.status}`);
    A.cookie = saved;
    const after = await A.req("POST", "/api/attempts", { questionId: "x", context: "GYM", timeTakenSec: 1 });
    expect(after.status === 401, `old cookie still works: ${after.status}`);
  });

  await check("admin: create → edit keeps option ids; PYQ import without year/shift/source is refused; delete", async () => {
    const admin = new Client("admin");
    const login = await admin.req("POST", "/api/auth/login", { email: process.env.SEED_ADMIN_EMAIL ?? "admin@jee-edge.local", password: process.env.SEED_ADMIN_PASSWORD ?? "Admin@JeeEdge2027" });
    expect(login.status === 200 && login.body.role === "ADMIN", `admin login ${login.status}`);
    const ch = await db.chapter.findFirstOrThrow();
    const q = {
      source: "PRACTICE", type: "MCQ", chapterSlug: ch.slug, level: 1, difficulty: "EASY", statement: "E2E temporary question statement",
      options: [{ text: "one", isCorrect: false, explanation: "no" }, { text: "two", isCorrect: true, explanation: "yes" }],
      solution: "E2E solution text", conceptTested: "x", formulaUsed: "x", whyFormula: "x", commonMistakes: "x",
    };
    const c = await admin.req("PUT", "/api/admin/questions", q);
    expect(c.status === 200, `create ${c.status} ${JSON.stringify(c.body)}`);
    const before = (await db.questionOption.findMany({ where: { questionId: c.body.id }, orderBy: { order: "asc" } })).map((o) => o.id);
    const e = await admin.req("PUT", "/api/admin/questions", { ...q, id: c.body.id, options: [{ text: "one!", isCorrect: true, explanation: "now right" }, { text: "two!", isCorrect: false, explanation: "now wrong" }] });
    expect(e.status === 200, `edit ${e.status}`);
    const after = await db.questionOption.findMany({ where: { questionId: c.body.id }, orderBy: { order: "asc" } });
    expect(after.map((o) => o.id).join() === before.join() && after[0].isCorrect && after[0].text === "one!", "option ids changed on edit");
    const bad = await admin.req("POST", "/api/admin/questions", { questions: [{ ...q, source: "PYQ" }] });
    expect(bad.status === 400, `unattributed PYQ import gave ${bad.status}`);
    const del = await admin.req("DELETE", `/api/admin/questions?id=${c.body.id}`);
    expect(del.status === 200, `delete ${del.status}`);
    return String(bad.body.error).slice(0, 90);
  });

  await check("public-site accounts and marks: unknown goes to sign-up, returning student enters, admin sees everything", async () => {
    const { paperBySlug } = await import("../pages-site/lib/mocks");
    const { MOCK_2027_QUESTIONS } = await import("../pages-site/lib/data");
    const paper = paperBySlug("2027-1")!;
    const qs = new Map(MOCK_2027_QUESTIONS.map((q) => [q.id, q]));
    const origin = "https://ruchirachowdary-1836.github.io";
    const post = (p: string, b: unknown, o = origin) => anon.req("POST", p, b, { origin: o });
    const who = { name: "E2E =Formula", email: `Site-${tag}@Test.local`, phone: "098765 43210" };
    const full = { ...who, className: "Class 12", city: "Hyderabad", state: "", school: "", consent: true };
    const data = (r: { body: unknown }) => r.body as { found?: boolean; token?: string };
    // accounts
    const unknown = await post("/api/site/login", who); expect(unknown.status === 200 && data(unknown).found === false, "unknown student let in");
    expect((await post("/api/site/register", { ...full, consent: false })).status === 400, "account without consent");
    expect((await post("/api/site/register", { ...full, phone: "12345" })).status === 400, "bad phone accepted");
    expect((await post("/api/site/register", full, "https://evil.example")).status === 403, "foreign site accepted");
    expect((await post("/api/site/register", full)).status === 200, "register failed");
    expect((await post("/api/site/register", full)).status === 409, "duplicate email accepted");
    expect((await post("/api/site/login", { ...who, phone: "9876543211" })).status === 401, "wrong phone let in");
    const back = await post("/api/site/login", { ...who, phone: "+91-98765-43210" }); expect(data(back).found === true && !!data(back).token, "returning student refused");
    expect(Object.keys(back.body as object).sort().join() === "found,name,ok,token", "sign-in returns more than it should");
    const token = data(back).token!;
    // marks: first 10 right, next 5 wrong, rest blank: 40 - 5 = 35
    const items = paper.ids.map((id, i) => ({ id, opt: i < 15 ? qs.get(id)!.options!.find((o) => o.correct === i < 10)!.text : null, num: "", sec: 60 }));
    const body = { token, candidate: { className: "Class 12", school: "", city: "Hyderabad", state: "" }, test: { id: `t-${tag}`, title: paper.title, kind: `mock-${paper.slug}`, takenAt: Date.now(), durationSec: 10800, usedSec: 4500, items } };
    expect((await post("/api/results", { ...body, token: "x".repeat(43) })).status === 401, "stored without an account");
    expect((await post("/api/results", { ...body, test: { ...body.test, items: items.slice(1) } })).status === 422, "short paper accepted");
    const ok = await post("/api/results", body); expect(ok.status === 200, `submit ${ok.status} ${JSON.stringify(ok.body)}`);
    expect((await post("/api/results", body)).status === 200, "resend refused");
    const rows = await db.siteResult.findMany({ where: { testId: `t-${tag}` } });
    expect(rows.length === 1 && rows[0].score === 35, `stored ${rows.length} rows, score ${rows[0]?.score}`);
    // admin
    const id = rows[0].studentId, q = `source=site&id=${id}`;
    for (const c of [anon, B]) {
      for (const p of ["/api/admin/results", "/api/admin/students"]) { const r = await c.req("GET", p); expect([401, 403].includes(r.status), `${c.label} read ${p}: ${r.status}`); }
      expect([401, 403].includes((await c.req("DELETE", `/api/admin/students?${q}`)).status), `${c.label} can delete`);
    }
    const admin = new Client("admin");
    await admin.req("POST", "/api/auth/login", { email: process.env.SEED_ADMIN_EMAIL ?? "admin@jee-edge.local", password: process.env.SEED_ADMIN_PASSWORD ?? "Admin@JeeEdge2027" });
    for (const p of ["/admin/students", `/admin/students/site/${id}`, "/admin/results", `/admin/results/site/${rows[0].id}`]) { const r = await admin.req("GET", p); expect(r.status === 200 && String(r.body).includes("E2E =Formula"), `${p}: ${r.status}`); }
    for (const p of ["/api/admin/results", "/api/admin/students"]) { const r = await admin.req("GET", p); expect(r.status === 200 && String(r.body).includes("+919876543210") && !/(^|,)"?=/m.test(String(r.body)), `${p}: missing the student or open to formulas`); }
    const edit = { source: "site", id, name: "E2E Fixed", email: who.email, phone: "9876543299", className: "Class 12", school: "", city: "Hyderabad", state: "" };
    expect((await admin.req("PATCH", "/api/admin/students", edit)).status === 200, "edit failed");
    expect((await post("/api/site/login", { ...who, phone: "9876543299" })).status === 200, "corrected phone refused");
    expect((await admin.req("DELETE", `/api/admin/students?${q}`)).status === 200, "delete failed");
    expect((await db.siteResult.count({ where: { studentId: id } })) === 0 && (await db.siteSession.count({ where: { studentId: id } })) === 0, "data kept after delete");
    expect((await post("/api/results", body)).status === 401, "deleted student can still send");
    const sample = await db.siteStudent.findFirst({ where: { id: { startsWith: "sample-" } } });
    if (sample) {
      expect((await admin.req("PATCH", "/api/admin/students", { ...edit, id: sample.id, email: sample.email, phone: sample.phone, name: "Sample Edited" })).status === 200, "a sample student can be edited");
      await admin.req("PATCH", "/api/admin/students", { ...edit, id: sample.id, email: sample.email, phone: sample.phone, name: sample.name });
    }
    const appB = await db.user.findUniqueOrThrow({ where: { email: `e2e-b-${tag}@test.local` } });
    const details = { className: "Class 11", school: "Admin School", city: "Pune", state: "Maharashtra" };
    expect((await admin.req("PATCH", "/api/admin/students", { source: "app", id: appB.id, name: appB.name, email: appB.email, phone: appB.phone, ...details })).status === 200, "admin cannot edit a study app student");
    const editedB = await db.user.findUniqueOrThrow({ where: { id: appB.id } });
    expect(Object.entries(details).every(([k, v]) => editedB[k as keyof typeof details] === v), "study app student's details not stored");
    const me = await db.user.findFirstOrThrow({ where: { role: "ADMIN" } });
    expect((await admin.req("DELETE", `/api/admin/students?source=app&id=${me.id}`)).status === 404, "an admin account can be deleted here");
    return "35/300 marked on the server";
  });

  // ───── study platform ─────
  const adminLogin = { email: process.env.SEED_ADMIN_EMAIL ?? "admin@jee-edge.local", password: process.env.SEED_ADMIN_PASSWORD ?? "Admin@JeeEdge2027" };
  const mail = (n: string) => `e2e-${n}-${tag}@test.local`;
  const idA = (await db.user.findUniqueOrThrow({ where: { email: mail("a") } })).id;

  // the logout check above signed A out
  expect((await A.req("POST", "/api/auth/login", { email: mail("a"), password: pw, as: "STUDENT" })).status === 200, "A could not sign in again");

  await check("two sign-ins: each accepts only its own role; pages send people to the right one", async () => {
    const c = new Client("x");
    expect((await c.req("POST", "/api/auth/login", { email: mail("a"), password: pw, as: "ADMIN" })).status === 401 && !c.cookie, "student entered through the admin sign-in");
    expect((await c.req("POST", "/api/auth/login", { ...adminLogin, as: "STUDENT" })).status === 403 && !c.cookie, "admin entered through the student sign-in");
    expect((await c.req("POST", "/api/auth/login", { ...adminLogin, as: "ADMIN" })).status === 200, "admin refused");
    const loc = async (p: string) => decodeURIComponent((await anon.req("GET", p)).location ?? "");
    expect((await loc("/admin/students")).endsWith("/admin/login?next=/admin/students"), await loc("/admin/students"));
    expect((await loc("/focus")).endsWith("/login?next=/focus"), await loc("/focus"));
    for (const p of ["/", "/login", "/admin/login", "/forgot-password", "/reset-password", "/contact", "/privacy", "/terms"]) expect((await anon.req("GET", p)).status === 200, p);
  });
  await check("sessions: remember me, refresh, expiry and logout", async () => {
    const raw = async (remember: boolean) => (await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: mail("a"), password: pw, as: "STUDENT", remember }) })).headers.getSetCookie().find((x) => x.startsWith("jee_session="))!;
    expect(/Expires=/i.test(await raw(true)), "remembered cookie has no expiry");
    const brief = await raw(false);
    expect(!/Expires=|Max-Age=/i.test(brief), "unremembered cookie outlives the browser");
    const c = new Client("s"); c.cookie = brief.split(";")[0];
    const id = createHash("sha256").update(c.cookie.split("=")[1]).digest("hex");
    await db.session.update({ where: { id }, data: { persistent: true, expiresAt: new Date(Date.now() + 5 * DAY) } });
    expect((await c.req("POST", "/api/auth/refresh")).body.active === true, "refresh failed");
    expect((await db.session.findUniqueOrThrow({ where: { id } })).expiresAt.getTime() > Date.now() + 29 * DAY, "expiry not moved");
    await db.session.update({ where: { id }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect((await c.req("GET", "/api/focus")).status === 401, "expired session accepted");
    expect(((await c.req("GET", "/dashboard")).location ?? "").includes("expired=1"), "expired session not explained");
    expect((await c.req("POST", "/api/auth/refresh")).body.active === false, "expired session revived");
    const d = new Client("d"); d.cookie = (await raw(true)).split(";")[0]; const old = d.cookie;
    await d.req("POST", "/api/auth/logout"); d.cookie = old;
    expect((await d.req("GET", "/api/focus")).status === 401, "session works after logout");
  });
  await check("students and visitors cannot use the new admin APIs or pages", async () => {
    for (const [m, p] of [["PATCH", "/api/admin/accounts"], ["POST", "/api/admin/accounts"], ["PUT", "/api/admin/cards"], ["DELETE", "/api/admin/cards?id=x"], ["POST", "/api/admin/materials"], ["PATCH", "/api/admin/materials"], ["DELETE", "/api/admin/materials?id=x"], ["PATCH", "/api/admin/messages"], ["DELETE", "/api/admin/messages?id=x"]] as const) {
      expect((await A.req(m, p, m === "DELETE" ? undefined : {})).status === 403, `student ${m} ${p}`);
      expect((await anon.req(m, p, m === "DELETE" ? undefined : {})).status === 401, `visitor ${m} ${p}`);
    }
    for (const p of ["", "/content", "/flashcards", "/materials", "/accounts", "/messages"]) { const r = await A.req("GET", "/admin" + p); expect(r.status >= 300 && r.status < 400 && !String(r.body).includes("Registered"), `page /admin${p}: ${r.status}`); }
  });
  await check("focus timer: counts while closed, records once, keeps partial sessions apart, refuses bad settings", async () => {
    const act = (body: unknown) => A.req("POST", "/api/focus", body);
    expect((await act({ action: "start" })).body.timer.status === "RUNNING", "not running");
    // as if it was started 40 minutes ago and every tab was closed
    const ago = new Date(Date.now() - 40 * 60_000);
    await db.focusTimer.update({ where: { userId: idA }, data: { startedAt: ago, sessionStartedAt: ago } });
    const both = await Promise.all([A.req("GET", "/api/focus"), A.req("GET", "/api/focus")]);
    const rows = await db.focusSession.findMany({ where: { userId: idA } });
    expect(rows.length === 1 && rows[0].completed && rows[0].spentSec === 1500, `${rows.length} sessions stored`);
    expect(Math.abs(rows[0].endedAt.getTime() - ago.getTime() - 1500_000) < 1000, "wrong end time");
    expect(both.filter((r) => r.body.finished === "FOCUS").length === 1 && both[0].body.timer.mode === "SHORT", "break did not follow");
    await act({ action: "mode", mode: "FOCUS" }); await act({ action: "start" });
    await db.focusTimer.update({ where: { userId: idA }, data: { startedAt: new Date(Date.now() - 300_000) } });
    expect((await act({ action: "pause" })).body.timer.status === "PAUSED", "not paused");
    const r = (await act({ action: "reset" })).body;
    expect(r.total.sessions === 1 && r.total.seconds >= 1799 && r.timer.status === "IDLE", JSON.stringify(r.total));
    const s = { action: "settings", focusMin: 50, shortMin: 10, longMin: 20, longEvery: 3, autoStart: true, sound: false };
    expect((await act(s)).body.timer.durationSec === 3000, "length not applied");
    expect((await act({ ...s, focusMin: 0 })).status === 400, "zero minutes accepted");
  });
  await check("PYQ papers: listed by year, open for signed-in students only", async () => {
    const list = (await import("../content/pyq-papers/papers.json")).default;
    const newest = Math.max(...list.map((p) => p.year)), page = String((await A.req("GET", "/pyq")).body), only22 = String((await A.req("GET", "/pyq?year=2022")).body);
    for (const p of list) {
      expect(page.includes(`/api/pyq-papers/${p.id}`) === (p.year === newest) && page.includes(`/pyq?year=${p.year}`), `${p.id} not reachable from the first page`);
      expect(only22.includes(`/api/pyq-papers/${p.id}`) === (p.year === 2022), `${p.id}: year filter`);
      const r = await fetch(`${BASE}/api/pyq-papers/${p.id}?download=1`, { headers: { cookie: A.cookie } }), b = Buffer.from(await r.arrayBuffer());
      expect(r.status === 200 && r.headers.get("content-type") === "application/pdf" && r.headers.get("content-disposition")!.startsWith("attachment") && b.length === p.bytes && b.subarray(0, 5).toString() === "%PDF-", `${p.id}: ${r.status} ${b.length}`);
    }
    expect((await anon.req("GET", `/api/pyq-papers/${list[0].id}`)).status === 401, "open without signing in");
    for (const id of ["nope", "..%2Fpapers.json", encodeURIComponent(list[0].file)]) expect((await A.req("GET", `/api/pyq-papers/${id}`)).status === 404, id);
    return `${list.length} papers`;
  });
  await check("flashcards: decks open, marks are saved and counted, unknown cards refused", async () => {
    const f = await db.formula.findFirstOrThrow({ where: { publishStatus: "PUBLISHED" }, include: { chapter: true } });
    const put = (cardType: string, itemId: string, mark: string | null) => A.req("PATCH", "/api/revision/review", { cardType, itemId, mark });
    expect((await put("FORMULA", f.slug, "MASTERED")).status === 200, "mark refused");
    expect((await db.reviewCard.findFirstOrThrow({ where: { userId: idA, itemId: f.slug } })).mark === "MASTERED", "mark not stored");
    expect((await put("NOTE", "no-topic~x~1", "MASTERED")).status === 404, "unknown card accepted");
    for (const p of ["/flashcards", `/flashcards/${f.chapter.slug}`, "/revision?deck=FORMULA", "/focus", "/materials"]) expect((await A.req("GET", p)).status === 200, p);
    expect((await db.reviewCard.count({ where: { mark: { not: null }, user: { email: mail("b") } } })) === 0, "another student's cards changed");
  });
  await check("hints do not give the answer away; XP is awarded once per question", async () => {
    const q = await db.question.findFirstOrThrow({ where: { publishStatus: "PUBLISHED", source: "PRACTICE", type: "MCQ", level: 1, attempts: { none: { user: { email: mail("b") } } } }, include: { options: true } });
    const h = await B.req("GET", `/api/questions/${q.id}/hints`);
    expect(h.status === 200 && Array.isArray(h.body.hints) && !("solution" in h.body), `hints ${h.status}`);
    expect((await anon.req("GET", `/api/questions/${q.id}/hints`)).status === 401, "visitor read hints");
    const send = async (right: boolean) => (await B.req("POST", "/api/attempts", { questionId: q.id, context: "GYM", selectedOptionId: q.options.find((o) => o.isCorrect === right)!.id, timeTakenSec: 5 })).body.xpGained;
    const got = [await send(false), await send(true), await send(true)];
    expect(got.join() === "2,8,0", got.join());
  });
  await check("forgot password: uniform reply, one-time link, every session ended", async () => {
    const ask = (email: string) => anon.req("POST", "/api/auth/forgot", { email });
    const [known, unknown] = [await ask(mail("b")), await ask(`nobody-${tag}@test.local`)];
    expect(known.status === 200 && JSON.stringify(known.body) === JSON.stringify(unknown.body), "reply reveals accounts");
    const admin = new Client("admin"); await admin.req("POST", "/api/auth/login", adminLogin);
    const u = await db.user.findUniqueOrThrow({ where: { email: mail("b") } });
    expect(String((await admin.req("GET", "/admin/accounts")).body).includes(mail("b")), "request not shown to the admin");
    const link = (await admin.req("POST", "/api/admin/accounts", { userId: u.id })).body.path as string, token = link.split("#")[1];
    expect(!(await db.passwordReset.findFirst({ where: { tokenHash: token } })), "token stored in readable form");
    const reset = () => anon.req("POST", "/api/auth/reset", { token, password: "New-Passw0rd-1" });
    expect((await reset()).status === 200, "reset failed");
    expect((await reset()).status === 400, "link worked twice");
    expect((await B.req("GET", "/api/focus")).status === 401, "old session survived");
    expect((await B.req("POST", "/api/auth/login", { email: mail("b"), password: "New-Passw0rd-1", as: "STUDENT" })).status === 200, "new password refused");
  });
  await check("admin: dashboard, cards, materials, roles and messages work", async () => {
    const admin = new Client("admin"); await admin.req("POST", "/api/auth/login", adminLogin);
    const home = await admin.req("GET", "/admin"); expect(home.status === 200 && String(home.body).includes("Subject engagement"), `/admin ${home.status}`);
    const chapter = await db.chapter.findFirstOrThrow({ where: { publishStatus: "PUBLISHED" } });
    const card = (await admin.req("PUT", "/api/admin/cards", { chapterId: chapter.id, front: `E2E card ${tag}`, back: "Answer" })).body.id;
    const deck = async () => String((await A.req("GET", `/flashcards/${chapter.slug}`)).body).includes(`E2E card ${tag}`);
    expect(card && !(await deck()), "draft card shown to students");
    await admin.req("POST", "/api/admin/review", { model: "conceptCard", id: card, publishStatus: "PUBLISHED" });
    expect(await deck(), "published card missing");
    expect((await admin.req("DELETE", `/api/admin/cards?id=${card}`)).status === 200, "card not deleted");
    const upload = async (text: string) => {
      const form = new FormData(); form.set("title", `E2E sheet ${tag}`); form.set("chapterId", chapter.id); form.set("file", new File([text], '../a"b.html', { type: "application/pdf" }));
      const r = await fetch(BASE + "/api/admin/materials", { method: "POST", headers: { cookie: admin.cookie }, body: form }); return { status: r.status, id: ((await r.json()) as { id?: string }).id };
    };
    expect((await upload("<script>alert(1)</script>")).status === 400, "HTML accepted as a PDF");
    const m = await upload("%PDF-1.4 test"); expect(m.status === 200, `upload ${m.status}`);
    const get = (cookie: string) => fetch(`${BASE}/api/materials/${m.id}`, { headers: { cookie } });
    expect((await get(A.cookie)).status === 404, "draft file readable");
    await admin.req("PATCH", "/api/admin/materials", { id: m.id, publishStatus: "PUBLISHED" });
    const file = await get(A.cookie);
    expect(file.status === 200 && file.headers.get("content-type") === "application/pdf" && /^attachment; filename="[\w -]+\.pdf"$/.test(file.headers.get("content-disposition")!), String(file.headers.get("content-disposition")));
    expect((await get("")).status === 401, "visitor read the file");
    expect(String((await A.req("GET", "/materials")).body).includes(`E2E sheet ${tag}`), "not listed");
    expect((await admin.req("DELETE", `/api/admin/materials?id=${m.id}`)).status === 200, "not deleted");
    const me = await db.user.findUniqueOrThrow({ where: { email: adminLogin.email } }), b = await db.user.findUniqueOrThrow({ where: { email: mail("b") } });
    expect((await admin.req("PATCH", "/api/admin/accounts", { userId: me.id, role: "STUDENT" })).status === 400, "admin demoted themself");
    expect((await admin.req("PATCH", "/api/admin/accounts", { userId: b.id, role: "ADMIN" })).status === 200 && (await db.user.findUniqueOrThrow({ where: { id: b.id } })).role === "ADMIN", "role not changed");
    await admin.req("PATCH", "/api/admin/accounts", { userId: b.id, role: "STUDENT" });
    await B.req("POST", "/api/auth/login", { email: mail("b"), password: "New-Passw0rd-1" });
    expect((await anon.req("POST", "/api/contact", { name: "E2E", email: mail("c"), message: `Contact test ${tag}` })).status === 200, "contact form failed");
    expect(String((await admin.req("GET", "/admin/messages")).body).includes(`Contact test ${tag}`), "message not shown");
    await db.contactMessage.deleteMany({ where: { email: mail("c") } });
  });
  await check("dashboard shows this student's own figures", async () => {
    const html = String((await A.req("GET", "/dashboard")).body);
    for (const t of ["Continue Learning", "Subject Progress", "Pomodoro Timer", "Flashcard Decks", "Daily Tasks", "Recent Activity", "Upcoming Study Goals", "Performance Analytics", "Quick Revision"]) expect(html.includes(t), `missing ${t}`);
    const got = (await db.userAchievement.findMany({ where: { userId: idA } })).map((a) => a.key);
    expect(got.includes("focus-1") && !got.includes("mock-1") === !(await db.mockAttempt.count({ where: { userId: idA, status: "SUBMITTED" } })), got.join());
  });

  // cleanup, also when a check stopped halfway
  await db.conceptCard.deleteMany({ where: { front: { startsWith: "E2E card " } } });
  await db.studyMaterial.deleteMany({ where: { title: { startsWith: "E2E sheet " } } });
  await db.contactMessage.deleteMany({ where: { email: { endsWith: `-${tag}@test.local` } } });
  await db.user.deleteMany({ where: { email: { endsWith: `-${tag}@test.local` } } });
  await db.mockExam.deleteMany({ where: { ownerId: null, id: { notIn: ["seed-full-mock-1", "seed-starter-mock-1"] }, attempts: { none: {} }, publishStatus: "DRAFT", title: { startsWith: "E2E" } } });

  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} end-to-end checks passed.`);
  await db.$disconnect();
  process.exit(failed.length ? 1 : 0);
}

main().catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
