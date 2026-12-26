import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { inTest } from "@/lib/community";
import { QUESTION_PUBLIC_SELECT } from "@/lib/questions";
import { Empty, PageHeader } from "@/components/ui";
import { SetPlayer } from "./SetPlayer";

export const metadata = { title: "Practice set" };

export default async function PracticeSet({ params }: { params: { id: string } }) {
  const user = await requireUser();
  const set = await db.practiceSet.findUnique({ where: { id: params.id } });
  if (!set || set.userId !== user.id) notFound();
  if (await inTest(user.id)) return <Empty title="You have a test in progress">Finish or submit it, then come back to this set.</Empty>;
  const [rows, tries, marks] = await Promise.all([
    db.question.findMany({ where: { id: { in: set.questionIds }, publishStatus: "PUBLISHED" }, select: QUESTION_PUBLIC_SELECT }),
    db.attempt.findMany({ where: { userId: user.id, setId: set.id }, orderBy: { createdAt: "asc" }, select: { questionId: true, isCorrect: true, timeTakenSec: true } }),
    db.bookmark.findMany({ where: { userId: user.id, itemType: "QUESTION", itemId: { in: set.questionIds } }, select: { itemId: true } }),
  ]);
  const by = new Map(rows.map((q) => [q.id, q]));
  // the first answer to each question is the one that counts for the set
  const first: Record<string, { ok: boolean; sec: number }> = {};
  for (const t of tries) first[t.questionId] ??= { ok: t.isCorrect, sec: t.timeTakenSec };
  const endsAt = set.durationMin ? set.startedAt.getTime() + set.durationMin * 60_000 : null;
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={set.title} subtitle={set.durationMin ? `${set.questionIds.length} questions in ${set.durationMin} minutes` : `${set.questionIds.length} questions, no time limit`} />
      <SetPlayer id={set.id} questions={set.questionIds.flatMap((id) => by.get(id) ?? [])} first={first} marked={marks.map((m) => m.itemId)} msLeft={endsAt === null ? null : endsAt - Date.now()} finished={!!set.finishedAt} read={(set.filters as { read?: { slug: string; name: string; score: number }[] }).read ?? []} />
    </div>
  );
}
