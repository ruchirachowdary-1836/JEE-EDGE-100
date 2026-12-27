import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/config";
import { settleIfExpired, type MockPattern } from "@/lib/exam";
import { CBT } from "./CBT";

export const metadata = { title: "Test in progress" };

export default async function ExamRoom({ params }: { params: { id: string } }) {
  const user = await requireUser();
  await settleIfExpired(params.id);
  const attempt = await db.mockAttempt.findUnique({
    where: { id: params.id },
    include: {
      mockExam: {
        include: {
          items: {
            orderBy: { order: "asc" },
            include: { question: { select: { id: true, type: true, statement: true, matchLists: true, passage: { select: { title: true, body: true } }, options: { select: { id: true, label: true, text: true }, orderBy: { order: "asc" } } } } },
          },
        },
      },
      responses: true,
      _count: { select: { events: { where: { warning: true } } } },
    },
  });
  if (!attempt || attempt.userId !== user.id) notFound();
  if (attempt.status === "SUBMITTED") redirect(`/exams/${attempt.id}/result`);
  const resp = new Map(attempt.responses.map((r) => [r.questionId, r]));
  const pattern = attempt.mockExam.pattern as unknown as MockPattern;
  const { proctor } = await getSettings();
  const reopened = Date.now() - attempt.startedAt.getTime() > 20_000;

  return (
    <CBT
      attemptId={attempt.id}
      title={attempt.mockExam.title}
      candidate={user.name}
      endsAt={attempt.endsAt.toISOString()}
      serverNow={new Date().toISOString()}
      marks={pattern.marks}
      types={pattern.types}
      numericalCap={pattern.numericalCap}
      proctor={attempt.mode === "PROCTORED" ? { faceCheck: proctor.faceCheck, snapshotSec: (attempt.consent as { pictures?: boolean } | null)?.pictures ? proctor.snapshotSec : 0, warnings: attempt._count.events, reopened } : null}
      questions={attempt.mockExam.items.map((it) => {
        const r = resp.get(it.questionId);
        return {
          id: it.question.id, section: it.section, type: it.question.type, statement: it.question.statement, matchLists: it.question.matchLists, passage: it.question.passage, options: it.question.options,
          selectedOptionId: r?.selectedOptionId ?? null, selectedOptionIds: r?.selectedOptionIds ?? [], numericalResponse: r?.numericalResponse ?? null, state: r?.state ?? "NOT_VISITED",
        };
      })}
    />
  );
}
