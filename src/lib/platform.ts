import "server-only";
import { db } from "./db";
import { SAMPLE_PREFIX } from "./sample";

/** Real students only: invented demo records and administrators are left out of every figure. */
const student = { role: "STUDENT" as const, NOT: { id: { startsWith: SAMPLE_PREFIX } } };
const like = `${SAMPLE_PREFIX}%`;

export async function platformStats() {
  const week = new Date(Date.now() - 7 * 86400_000), month = new Date(Date.now() - 30 * 86400_000);
  const real = { user: student };
  const [app, site, newApp, newSite, activeApp, activeSite, focus, bySubject, daily, exams, siteExams, cards, topCards, topics, resets, messages, recent] = await Promise.all([
    db.user.count({ where: student }),
    db.siteStudent.count({ where: { NOT: { id: { startsWith: SAMPLE_PREFIX } } } }),
    db.user.count({ where: { ...student, createdAt: { gte: week } } }),
    db.siteStudent.count({ where: { NOT: { id: { startsWith: SAMPLE_PREFIX } }, createdAt: { gte: week } } }),
    db.studyEvent.groupBy({ by: ["userId"], where: { ...real, createdAt: { gte: week } } }),
    db.siteStudent.count({ where: { NOT: { id: { startsWith: SAMPLE_PREFIX } }, lastSeenAt: { gte: week } } }),
    db.focusSession.aggregate({ where: { ...real, mode: "FOCUS" }, _count: true, _sum: { spentSec: true } }),
    db.$queryRaw<{ slug: string; name: string; answers: number; correct: number; students: number }[]>`
      SELECT s.slug, s.name, COUNT(a.id)::int AS answers, COUNT(a.id) FILTER (WHERE a."isCorrect")::int AS correct, COUNT(DISTINCT a."userId")::int AS students
      FROM "Subject" s
      LEFT JOIN "Question" q ON q."subjectId" = s.id
      LEFT JOIN ("Attempt" a JOIN "User" u ON u.id = a."userId" AND u.role = 'STUDENT' AND u.id NOT LIKE ${like}) ON a."questionId" = q.id AND a."createdAt" >= ${month}
      GROUP BY s.id ORDER BY s."order"`,
    db.$queryRaw<{ day: string; answers: number; students: number }[]>`
      SELECT to_char(d, 'DD Mon') AS day, COUNT(a.id)::int AS answers, COUNT(DISTINCT a."userId")::int AS students
      FROM generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - 13, (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day') d
      LEFT JOIN ("Attempt" a JOIN "User" u ON u.id = a."userId" AND u.role = 'STUDENT' AND u.id NOT LIKE ${like}) ON (a."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')::date = d::date
      GROUP BY d ORDER BY d`,
    db.mockAttempt.findMany({ where: { ...real, status: "SUBMITTED", score: { not: null } }, select: { score: true, summary: true } }),
    db.siteResult.findMany({ where: { NOT: { studentId: { startsWith: SAMPLE_PREFIX } } }, select: { score: true, max: true } }),
    db.reviewCard.groupBy({ by: ["mark"], where: real, _count: true }),
    db.reviewCard.groupBy({ by: ["cardType"], where: { ...real, mark: "MASTERED" }, _count: true }),
    db.topicProgress.aggregate({ where: real, _count: { notesCompletedAt: true, masteredAt: true } }),
    db.passwordReset.count({ where: { requested: true, usedAt: null, tokenHash: null } }),
    db.contactMessage.count({ where: { handledAt: null } }),
    db.studyEvent.findMany({ where: real, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, kind: true, label: true, createdAt: true, user: { select: { id: true, name: true } } } }),
  ]);
  const pcts = [
    ...exams.map((e) => ({ score: e.score!, max: (e.summary as { max?: number } | null)?.max ?? 0 })), ...siteExams,
  ].filter((e) => e.max > 0).map((e) => (e.score / e.max) * 100);
  return {
    students: app + site, newStudents: newApp + newSite, active: activeApp.length + activeSite,
    focusSessions: focus._count, focusSec: focus._sum.spentSec ?? 0,
    bySubject: bySubject.map((s) => ({ ...s, accuracy: s.answers ? Math.round((s.correct / s.answers) * 100) : 0 })), daily,
    exams: pcts.length, examAverage: pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length) : null,
    cardsMet: cards.reduce((a, c) => a + c._count, 0), cardsMastered: cards.find((c) => c.mark === "MASTERED")?._count ?? 0, topCards: topCards.map((c) => ({ type: c.cardType, n: c._count })),
    notesDone: topics._count.notesCompletedAt, topicsMastered: topics._count.masteredAt, resets, messages, recent,
  };
}
