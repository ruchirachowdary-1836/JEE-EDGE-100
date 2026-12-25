import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { authorName, AUTHOR, inTest } from "@/lib/community";
import { Card, PageHeader } from "@/components/ui";
import { GroupTools, NewThread } from "../../actions";
import { chapterChoices, InTest, ThreadList } from "../../ThreadList";

export const metadata = { title: "Study group" };

export default async function GroupPage({ params, searchParams }: { params: { id: string }; searchParams: { page?: string } }) {
  const user = await requireUser();
  if (await inTest(user.id)) return <InTest />;
  const g = await db.studyGroup.findFirst({ where: { id: params.id, ...(user.role === "ADMIN" ? {} : { members: { some: { userId: user.id } } }) }, include: { members: { include: { user: AUTHOR }, orderBy: { joinedAt: "asc" } } } });
  if (!g) notFound();
  const since = new Date(Date.now() - 7 * 86400_000), ids = g.members.map((m) => m.userId);
  // different questions answered correctly this week, so repeating one easy question does not help
  const solved = await db.attempt.findMany({ where: { userId: { in: ids }, isCorrect: true, createdAt: { gte: since } }, distinct: ["userId", "questionId"], select: { userId: true } });
  const count = new Map<string, number>(); for (const a of solved) count.set(a.userId, (count.get(a.userId) ?? 0) + 1);
  const page = Math.max(1, Math.min(500, Number(searchParams.page) || 1));
  return (
    <div>
      <PageHeader title={g.name} subtitle="Only members can read what is posted here. Share the code with friends to add them." actions={<GroupTools id={g.id} code={g.code} />} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="space-y-4">{g.members.some((m) => m.userId === user.id) && <NewThread chapters={await chapterChoices()} groupId={g.id} />}<ThreadList user={user} page={page} where={{ groupId: g.id }} href={(p) => `/community/groups/${g.id}?page=${p}`} empty="Post the first doubt for your group." /></div>
        <Card className="h-fit"><h2 className="h2">Members</h2><p className="muted mb-3 text-xs">Different questions solved in the last 7 days</p><ol className="space-y-2 text-sm">{[...g.members].sort((a, b) => (count.get(b.userId) ?? 0) - (count.get(a.userId) ?? 0)).map((m) => <li key={m.userId} className="flex justify-between gap-2"><span className="truncate">{authorName(m.user)}{m.userId === user.id && " (you)"}</span><strong>{count.get(m.userId) ?? 0}</strong></li>)}</ol></Card>
      </div>
    </div>
  );
}
