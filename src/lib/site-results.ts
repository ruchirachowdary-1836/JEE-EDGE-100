import "server-only";
import { z } from "zod";
import { db } from "./db";
import { HttpError } from "./auth";
import { studentByToken } from "./site-accounts";
import type { ReportInput } from "./report";
import { chapterLabel, type ExamSummary, type MockPattern } from "./exam";
import { freeBlanks } from "./scoring";
import { ALL_QUESTIONS_WITH_MOCKS } from "@site/lib/data";
import { paperBySlug } from "@site/lib/mocks";
import { scoreTest, toMeta, toReport } from "@site/lib/score";

const byId = new Map(ALL_QUESTIONS_WITH_MOCKS.map((q) => [q.id, q]));
const metaById = new Map(ALL_QUESTIONS_WITH_MOCKS.map((q) => [q.id, toMeta(q)]));

const str = (max: number) => z.string().trim().max(max).default("");
export const submissionSchema = z.object({
  token: z.string().min(20).max(80),
  /** printed on the marksheet; name, email and phone always come from the account */
  candidate: z.object({ className: str(30), school: str(100), city: str(60), state: str(60) }),
  test: z.object({
    id: z.string().min(3).max(60),
    title: z.string().trim().min(1).max(140),
    kind: z.string().max(40).optional(),
    takenAt: z.number().int().positive(),
    durationSec: z.number().int().min(30).max(6 * 3600),
    usedSec: z.number().int().min(0).max(6 * 3600),
    /** the chosen option is sent as its text, so a student on a cached older page is still marked against the right option */
    items: z.array(z.object({ id: z.string().max(140), opt: z.string().max(1000).nullable(), num: z.string().max(30), sec: z.number().int().min(0).max(6 * 3600) })).min(1).max(120),
  }),
});
export type Submission = z.infer<typeof submissionSchema>;

/** Re-marks the submitted responses against the question bank and stores the result. Sending the same test again changes nothing. */
export async function storeSubmission(s: Submission) {
  const account = await studentByToken(s.token);
  const paper = s.test.kind?.startsWith("mock-") ? paperBySlug(s.test.kind.slice(5)) : undefined;
  if (s.test.kind?.startsWith("mock-") && !paper) throw new HttpError(422, "Unknown paper.");
  const sent = new Map(s.test.items.map((i) => [i.id, i]));
  const ids = paper ? paper.ids : [...sent.keys()];
  if (sent.size !== s.test.items.length || ids.length !== sent.size || !ids.every((id) => sent.has(id) && byId.has(id))) throw new HttpError(422, "The question list does not match this paper.");

  const resp: Record<string, { opt: number | null; num: string }> = {};
  const qTime: Record<string, number> = {};
  for (const id of ids) {
    const i = sent.get(id)!, q = byId.get(id)!;
    const opt = i.opt === null ? null : (q.options ?? []).findIndex((o) => o.text === i.opt);
    if (opt === -1) throw new HttpError(422, "This paper was updated. Please reload the page.");
    resp[id] = { opt, num: i.num };
    qTime[id] = i.sec;
  }
  const durationSec = paper?.durationSec ?? s.test.durationSec;
  const title = paper?.title ?? s.test.title;
  const takenAt = Math.min(s.test.takenAt, Date.now());
  const rec = scoreTest({ id: s.test.id, title, ids, durationSec, resp, numericalCap: paper?.numericalCap, qTime, kind: s.test.kind }, byId, Math.min(s.test.usedSec, durationSec), takenAt);
  const { candidate: _c, ...report } = toReport(rec, metaById, { name: "" });

  const student = await db.siteStudent.update({ where: { id: account.id }, data: { ...s.candidate, lastSeenAt: new Date() } });
  const data = { kind: rec.kind ?? "custom", title, score: rec.score, max: rec.max, correct: rec.correct, incorrect: rec.incorrect, unattempted: rec.unattempted, usedSec: rec.usedSec, durationSec, report: report as object, takenAt: new Date(takenAt) };
  await db.siteResult.upsert({ where: { studentId_testId: { studentId: student.id, testId: s.test.id } }, create: { studentId: student.id, testId: s.test.id, ...data }, update: {} });
  return { score: rec.score, max: rec.max };
}

// ───────── Admin views: public-site results and signed-in exam attempts in one list ─────────
export type ResultRow = { source: "site" | "app"; id: string; studentRef: string; name: string; className: string; school: string; place: string; email: string; phone: string; title: string; score: number; max: number; correct: number; incorrect: number; unattempted: number; usedSec: number; takenAt: Date };
export const LIST_CAP = 5000;
const APP_STUDENT = { id: true, name: true, email: true, phone: true, className: true, school: true, city: true, state: true } as const;
const place = (s: { city: string; state: string }) => [s.city, s.state].filter(Boolean).join(", ");

export async function allResults(): Promise<{ rows: ResultRow[]; capped: boolean }> {
  const [site, app] = await Promise.all([
    db.siteResult.findMany({ orderBy: { takenAt: "desc" }, take: LIST_CAP, select: { id: true, title: true, score: true, max: true, correct: true, incorrect: true, unattempted: true, usedSec: true, takenAt: true, student: true } }),
    db.mockAttempt.findMany({ where: { status: "SUBMITTED", score: { not: null } }, orderBy: { startedAt: "desc" }, take: LIST_CAP, select: { id: true, submittedAt: true, startedAt: true, score: true, summary: true, mockExam: { select: { title: true } }, user: { select: APP_STUDENT } } }),
  ]);
  const rows: ResultRow[] = site.map(({ student: s, ...r }) => ({ ...r, source: "site", studentRef: s.id, name: s.name, className: s.className, school: s.school, place: place(s), email: s.email, phone: s.phone }));
  for (const a of app) {
    const s = a.summary as unknown as ExamSummary | null;
    if (!s) continue;
    rows.push({ source: "app", id: a.id, studentRef: a.user.id, name: a.user.name, className: a.user.className, school: a.user.school, place: place(a.user), email: a.user.email, phone: a.user.phone, title: a.mockExam.title, score: s.score, max: s.max, correct: s.correct, incorrect: s.incorrect, unattempted: s.unattempted, usedSec: s.timeSec, takenAt: a.submittedAt ?? a.startedAt });
  }
  rows.sort((a, b) => b.takenAt.getTime() - a.takenAt.getTime());
  return { rows, capped: site.length === LIST_CAP || app.length === LIST_CAP };
}

export type ResultFilter = { q?: string; exam?: string; sort?: string };
export function filterResults(rows: ResultRow[], f: ResultFilter) {
  const q = f.q?.trim().toLowerCase();
  const out = rows.filter((r) => (!f.exam || r.title === f.exam) && (!q || [r.name, r.email, r.phone, r.school, r.place, r.className].some((v) => v.toLowerCase().includes(q))));
  const p = (r: ResultRow) => (r.max ? r.score / r.max : 0);
  if (f.sort === "high") out.sort((a, b) => p(b) - p(a));
  if (f.sort === "low") out.sort((a, b) => p(a) - p(b));
  if (f.sort === "name") out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

/** Full report for one signed-in attempt, in the same shape as a public-site result. */
export async function appReport(attemptId: string, userId?: string): Promise<ReportInput | null> {
  const a = await db.mockAttempt.findUnique({
    where: { id: attemptId },
    include: { user: { select: APP_STUDENT }, responses: true, mockExam: { include: { items: { orderBy: { order: "asc" }, include: { question: { include: { chapter: { select: { name: true } }, topic: { select: { name: true } } } } } } } } },
  });
  const s = a?.summary as unknown as ExamSummary | null;
  if (!a || !s || (userId && a.user.id !== userId)) return null;
  const resp = new Map(a.responses.map((r) => [r.questionId, r]));
  const free = freeBlanks(a.mockExam.items.map((it) => ({ id: it.questionId, section: it.section, numerical: it.question.type === "NUMERICAL", ok: resp.get(it.questionId)?.isCorrect ?? null })), (a.mockExam.pattern as unknown as MockPattern).numericalCap);
  return {
    id: a.id, title: a.mockExam.title, takenAt: (a.submittedAt ?? a.startedAt).getTime(), durationSec: a.mockExam.durationMin * 60, usedSec: Math.min(a.mockExam.durationMin * 60, Math.round(((a.submittedAt ?? a.endsAt).getTime() - a.startedAt.getTime()) / 1000)),
    candidate: { name: a.user.name, className: a.user.className, school: a.user.school, city: a.user.city, state: a.user.state, email: a.user.email, phone: a.user.phone }, score: s.score, max: s.max, correct: s.correct, incorrect: s.incorrect, unattempted: s.unattempted, perSubject: s.perSubject,
    items: a.mockExam.items.flatMap((it, i) => { if (free.has(it.questionId)) return []; const r = resp.get(it.questionId), chapter = chapterLabel(it.question); return { n: i + 1, subject: it.section, chapter, topic: it.question.topic?.name ?? chapter, numerical: it.question.type === "NUMERICAL", difficulty: it.questionId.startsWith("pyq-") ? "" : it.question.difficulty, ok: r?.isCorrect ?? null, sec: r?.timeSpentSec ?? 0 }; }),
  };
}

// ───────── Every account, including students who have not taken an exam yet ─────────
export type StudentRow = { source: "site" | "app"; id: string; name: string; /** study app only */ rollNo: string; email: string; phone: string; className: string; school: string; place: string; joinedAt: Date; exams: number; average: number | null; best: number | null; lastExamAt: Date | null };

export async function allStudents(): Promise<StudentRow[]> {
  const [site, app, { rows }] = await Promise.all([
    db.siteStudent.findMany(),
    db.user.findMany({ where: { role: "STUDENT" }, select: { ...APP_STUDENT, rollNo: true, createdAt: true } }),
    allResults(),
  ]);
  const byStudent = new Map<string, ResultRow[]>();
  for (const r of rows) { const k = `${r.source}:${r.studentRef}`; byStudent.set(k, [...(byStudent.get(k) ?? []), r]); }
  const marks = (k: string) => {
    const list = byStudent.get(k) ?? [], p = list.map((r) => (r.max ? Math.round((r.score / r.max) * 100) : 0));
    return { exams: list.length, average: p.length ? Math.round(p.reduce((a, b) => a + b, 0) / p.length) : null, best: p.length ? Math.max(...p) : null, lastExamAt: list[0]?.takenAt ?? null };
  };
  return [
    ...site.map((s): StudentRow => ({ source: "site", id: s.id, name: s.name, rollNo: "", email: s.email, phone: s.phone, className: s.className, school: s.school, place: place(s), joinedAt: s.createdAt, ...marks(`site:${s.id}`) })),
    ...app.map((u): StudentRow => ({ source: "app", id: u.id, name: u.name, rollNo: u.rollNo ?? "", email: u.email, phone: u.phone, className: u.className, school: u.school, place: place(u), joinedAt: u.createdAt, ...marks(`app:${u.id}`) })),
  ].sort((a, b) => b.joinedAt.getTime() - a.joinedAt.getTime());
}

export type StudentFilter = { q?: string; show?: string; sort?: string };
export function filterStudents(rows: StudentRow[], f: StudentFilter) {
  const q = f.q?.trim().toLowerCase();
  const out = rows.filter((r) => (!q || [r.name, r.rollNo, r.email, r.phone, r.school, r.place, r.className].some((v) => v.toLowerCase().includes(q))) && (f.show === "none" ? !r.exams : f.show === "taken" ? r.exams > 0 : true));
  if (f.sort === "high") out.sort((a, b) => (b.average ?? -999) - (a.average ?? -999));
  if (f.sort === "low") out.sort((a, b) => (a.average ?? 999) - (b.average ?? 999));
  if (f.sort === "exams") out.sort((a, b) => b.exams - a.exams);
  if (f.sort === "name") out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

export async function siteReport(id: string): Promise<{ report: ReportInput; studentId: string } | null> {
  const r = await db.siteResult.findUnique({ where: { id }, include: { student: true } });
  if (!r) return null;
  const { name, className, school, city, state, email, phone } = r.student;
  return { studentId: r.studentId, report: { ...(r.report as unknown as Omit<ReportInput, "candidate">), candidate: { name, className, school, city, state, email, phone } } };
}
