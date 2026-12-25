import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { arenaBoard } from "@/lib/challenges";
import { db } from "@/lib/db";
import { Card, PageHeader } from "@/components/ui";
import { cn } from "@/lib/utils";
import { ArenaGame } from "./ArenaGame";

export const metadata = { title: "Formula Arena" };

export default async function Arena() {
  const user = await requireUser();
  const [board, runs] = await Promise.all([arenaBoard(), db.arenaRun.findMany({ where: { userId: user.id, endedAt: { not: null } }, orderBy: { endedAt: "desc" }, take: 5, select: { id: true, score: true, correct: true, total: true } })]);
  return (
    <div>
      <PageHeader title="Formula Arena" subtitle="Ten formulas in two and a half minutes. The ones you miss go back into your flashcards." actions={<Link href="/formulas" className="btn-ghost">Formula Lab</Link>} />
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <ArenaGame />
        <div className="space-y-6">
          <Card><h2 className="h2 mb-3">Best this week</h2>{board.length ? <ol className="space-y-1 text-sm">{board.slice(0, 10).map((r) => <li key={r.userId} className={cn("flex justify-between rounded-lg px-2 py-1.5", r.userId === user.id && "bg-electric-500/15 font-semibold")}><span>{r.rank}. {r.name}{r.userId === user.id && " (you)"}</span><span>{r.score}</span></li>)}</ol> : <p className="muted text-sm">Nobody has played this week. Set the first score.</p>}</Card>
          {runs.length > 0 && <Card><h2 className="h2 mb-3">Your last rounds</h2><ul className="space-y-1 text-sm">{runs.map((r) => <li key={r.id} className="flex justify-between"><span className="muted">{r.correct} of {r.total} right</span><strong>{r.score}</strong></li>)}</ul></Card>}
        </div>
      </div>
    </div>
  );
}
