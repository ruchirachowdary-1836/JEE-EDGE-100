import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/config";
import { settleIfExpired, type MockPattern } from "@/lib/exam";
import { ensureTimetable, fillPaper, isScheduled } from "@/lib/timetable";
import { CheckIn } from "./CheckIn";

export const metadata = { title: "Before you start" };

export default async function ExamCheck({ params }: { params: { mockId: string } }) {
  const user = await requireUser();
  if (isScheduled(params.mockId)) { await ensureTimetable(); if (await db.mockExam.count({ where: { id: params.mockId, opensAt: { lte: new Date() } } })) await fillPaper(params.mockId); }
  const [mock, settings] = await Promise.all([db.mockExam.findUnique({ where: { id: params.mockId }, include: { items: { select: { question: { select: { type: true } } } } } }), getSettings()]);
  if (!mock || (mock.publishStatus !== "PUBLISHED" && mock.ownerId !== user.id)) notFound();
  const live = await db.mockAttempt.findFirst({ where: { userId: user.id, mockExamId: mock.id, status: "IN_PROGRESS" } });
  if (live) {
    await settleIfExpired(live.id);
    if (live.endsAt.getTime() > Date.now()) redirect(`/exams/${live.id}`);
  }
  if (mock.opensAt && mock.opensAt > new Date()) redirect("/exams");
  const before = await db.mockAttempt.count({ where: { userId: user.id, mockExamId: mock.id } });
  const counts: Record<string, number> = {};
  for (const i of mock.items) counts[i.question.type] = (counts[i.question.type] ?? 0) + 1;
  const open = !mock.closesAt || mock.closesAt > new Date();
  return (
    <CheckIn mockId={mock.id} title={mock.title} minutes={mock.durationMin} counts={counts} pattern={mock.pattern as unknown as MockPattern}
      proctoring={mock.proctoring as "OFF" | "OPTIONAL" | "REQUIRED"} rules={settings.proctor}
      ranked={mock.ranked ? (user.role !== "STUDENT" ? "admin" : !open ? "closed" : before ? "again" : "yes") : "no"} />
  );
}
