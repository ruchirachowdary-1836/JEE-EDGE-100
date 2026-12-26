import { fullStatement } from "@/lib/statement";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiState } from "@/lib/ai";
import { mayOpen } from "@/lib/questions";
import { PageHeader } from "@/components/ui";
import { DoubtSolver } from "./DoubtSolver";

export const metadata = { title: "Doubt Solver" };

export default async function Doubts({ searchParams }: { searchParams: { q?: string } }) {
  const user = await requireUser();
  const [ai, q] = await Promise.all([
    aiState(user.id),
    searchParams.q ? db.question.findFirst({ where: { id: searchParams.q, publishStatus: "PUBLISHED" }, select: { id: true, statement: true, passage: { select: { title: true, body: true } }, options: { select: { label: true, text: true }, orderBy: { order: "asc" } }, topic: { select: { name: true, slug: true } } } }) : null,
  ]);
  const open = q && (await mayOpen(user.id, q.id)) ? q : null;
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Doubt Solver" subtitle={open ? "Work through this question one step at a time." : "Ask about a problem, an idea or a photo of your page."} />
      <DoubtSolver key={open?.id ?? "free"} ai={ai} question={open && { ...open, statement: fullStatement(open) }} />
    </div>
  );
}
