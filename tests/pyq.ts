/* Sits every past paper against a running server: all right, then checks the marks, the "any 5" rule and the marksheet page.
 * Run: npm run build && npm run start   (in another terminal), then npm run test:pyq
 * Creates one throwaway student and deletes it at the end. */
import papers from "../content/pyq-papers/papers.json";
import { check, Client, db, expect, results } from "./client";

type Summary = { max: number; correct: number; incorrect: number; unattempted: number; perChapter: { chapter: string; total: number }[] };

async function main() {
  const email = `e2e-pyq-${Date.now().toString(36)}@test.local`, A = new Client("A"), anon = new Client("anon");
  const reg = await A.req("POST", "/api/auth/register", { name: "E2E Papers", email, phone: "98765 43210", password: "E2e-Passw0rd-long" });
  if (reg.status !== 200) throw new Error(`register: ${reg.status} ${JSON.stringify(reg.body)}`);
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  const load = (id: string) => db.mockExam.findUniqueOrThrow({ where: { id: `pyq-${id}` }, include: { items: { orderBy: { order: "asc" }, include: { question: { include: { options: true } } } } } });
  type Item = Awaited<ReturnType<typeof load>>["items"][number];
  /** Starts a paper, writes the answers `pick` gives, submits it and returns the attempt. */
  const sit = async (id: string, pick: (i: Item, n: number) => { selectedOptionId?: string; numericalResponse?: number } | null) => {
    const mock = await load(id), s = await A.req("POST", "/api/exams/start", { mode: "mock", mockExamId: mock.id, consent: { camera: true, pictures: false } });
    expect(s.status === 200, `start: ${s.status} ${JSON.stringify(s.body)}`);
    const attempt = await db.mockAttempt.findFirstOrThrow({ where: { userId: user.id, mockExamId: mock.id, status: "IN_PROGRESS" } });
    const data = mock.items.flatMap((i, n) => { const a = pick(i, n); return a ? [{ mockAttemptId: attempt.id, questionId: i.questionId, state: "ANSWERED" as const, ...a }] : []; });
    await db.mockResponse.deleteMany({ where: { mockAttemptId: attempt.id, questionId: { in: data.map((d) => d.questionId) } } });
    await db.mockResponse.createMany({ data });
    const done = await A.req("POST", `/api/exams/${attempt.id}/submit`);
    expect(done.status === 200, `submit: ${done.status} ${JSON.stringify(done.body)}`);
    const row = await db.mockAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
    return { id: attempt.id, score: row.score!, summary: row.summary as unknown as Summary, mock };
  };
  const right = ({ question: q }: Item) => (q.type === "NUMERICAL" ? { numericalResponse: q.numericalAnswer ?? 1 } : { selectedOptionId: (q.options.find((o) => o.isCorrect) ?? q.options[0]).id });

  for (const p of papers) await check(`${p.id}: one shift, one test, every answer right gives full marks`, async () => {
    const { id, score, summary, mock } = await sit(p.id, right);
    expect(mock.items.every((i) => i.questionId.startsWith(`pyq-${p.id}-q`)), "holds a question of another paper");
    expect(new Set(mock.items.map((i) => i.questionId)).size === (p.paper === "B.Arch" ? 80 : p.questions), `${mock.items.length} questions`);
    expect(score === 300 && summary.max === 300, `${score} of ${summary.max}`);
    expect(summary.incorrect === 0 && summary.unattempted === 0, JSON.stringify(summary).slice(0, 120));
    const html = await A.req("GET", `/exams/${id}/result`);
    expect(html.status === 200 && String(html.body).includes("arksheet"), `result page ${html.status}`);
    for (const i of mock.items) { const src = /\/api\/pyq-image\/[a-z0-9-]+\/\d\d/.exec(i.question.statement)?.[0]; expect(src || i.question.options.some((o) => o.text), `${i.questionId} shows nothing`); }
  });

  const old = "jee-main-2022-june-24-shift-1";
  await check("any 5: a sixth numerical answer is not marked", async () => {
    let n = 0;
    const { summary, score } = await sit(old, (i) => (i.section === "physics" && i.question.type === "NUMERICAL" ? (n++ < 5 ? { numericalResponse: -987654 } : right(i)) : null));
    expect(score === -5 && summary.incorrect === 5 && summary.correct === 0 && summary.max === 300, `${score}, ${JSON.stringify(summary).slice(0, 120)}`);
  });
  await check("a blank paper scores 0 with 75 skipped", async () => {
    const { summary, score } = await sit(old, () => null);
    expect(score === 0 && summary.unattempted === 75, `${score}, ${summary.unattempted}`);
  });
  await check("question pictures need a sign-in and a listed paper", async () => {
    expect((await A.req("GET", `/api/pyq-image/${old}/01`)).status === 200, "not shown to a student");
    expect((await anon.req("GET", `/api/pyq-image/${old}/01`)).status === 401, "shown without an account");
    for (const bad of [`${old}/1`, `${old}/99`, "nope/01", "..%2F..%2Fpapers/01"]) expect((await A.req("GET", `/api/pyq-image/${bad}`)).status === 404, bad);
  });

  await db.user.delete({ where: { id: user.id } });
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} past-paper checks passed.`);
  await db.$disconnect();
  process.exit(failed.length ? 1 : 0);
}

main().catch(async (e) => { console.error(e); await db.$disconnect(); process.exit(1); });
