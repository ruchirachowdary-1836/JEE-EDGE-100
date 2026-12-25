import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { blockers, duplicates, warnings } from "@/lib/question-checks";
import { SAMPLE_PREFIX } from "@/lib/sample";
import { Card, PageHeader, Stat } from "@/components/ui";

export const metadata = { title: "Admin · Quality checks" };
const TRIES = 20;

export default async function QualityPage() {
  await requireUser("ADMIN");
  const [all, stats] = await Promise.all([
    db.question.findMany({ include: { options: { orderBy: { order: "asc" } }, chapter: { select: { name: true } } } }),
    db.attempt.groupBy({ by: ["questionId", "isCorrect"], where: { user: { role: "STUDENT", NOT: { id: { startsWith: SAMPLE_PREFIX } } } }, _count: true }),
  ]);
  const by = new Map(all.map((q) => [q.id, q])), use = new Map<string, { n: number; ok: number }>();
  for (const s of stats) { const u = use.get(s.questionId) ?? { n: 0, ok: 0 }; u.n += s._count; if (s.isCorrect) u.ok += s._count; use.set(s.questionId, u); }
  const bad = all.map((q) => ({ q, why: blockers(q) })).filter((x) => x.why.length), soft = all.map((q) => ({ q, why: warnings(q) })).filter((x) => x.why.length), same = duplicates(all);
  // almost everyone wrong often means the stored answer is wrong
  const odd = [...use].filter(([, u]) => u.n >= TRIES && u.ok / u.n < 0.1).map(([id, u]) => ({ q: by.get(id)!, u })).filter((x) => x.q);
  const Row = ({ id, children }: { id: string; children?: React.ReactNode }) => { const q = by.get(id)!; return <li className="py-3 text-sm"><Link className="link line-clamp-2" href={`/admin/questions/${id}`}>{q.chapter.name}: {q.statement.replace(/\$[^$]*\$/g, "…").slice(0, 140)}</Link>{children}</li>; };
  const Part = ({ title, about, n, children }: { title: string; about: string; n: number; children: React.ReactNode }) => <Card><h2 className="h2">{title} ({n})</h2><p className="muted text-sm">{about}</p>{n === 0 ? <p className="mt-3 text-sm text-emerald-600 dark:text-emerald-400">Nothing found.</p> : <ul className="mt-2 max-h-[480px] divide-y divide-[var(--border)] overflow-y-auto">{children}</ul>}</Card>;
  return (
    <div className="space-y-6">
      <PageHeader title="Quality checks" subtitle="Run on every question each time this page opens. They find slips in form. They cannot tell whether the physics is right." actions={<Link href="/admin/questions" className="btn-ghost">All questions</Link>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Questions checked" value={all.length} /><Stat label="Errors" value={bad.length} /><Stat label="Possible copies" value={same.length} /><Stat label="Suspicious answers" value={odd.length} /></div>
      <Part title="Errors" about="These would mislead students, so they cannot be published." n={bad.length}>{bad.map(({ q, why }) => <Row key={q.id} id={q.id}><p className="mt-1 text-rose-500">{why.join(" ")}</p></Row>)}</Part>
      <Part title="Possible copies" about="Same wording and the same numbers." n={same.length}>{same.slice(0, 200).map((p) => <Row key={p.a + p.b} id={p.a}><p className="muted mt-1">{p.kind === "Same" ? "The same as" : `${Math.round(p.score * 100)}% alike with`} <Link className="link" href={`/admin/questions/${p.b}`}>{by.get(p.b)!.statement.replace(/\$[^$]*\$/g, "…").slice(0, 100)}</Link></p></Row>)}</Part>
      <Part title="Suspicious answers" about={`Fewer than 1 in 10 answers are right, over at least ${TRIES} answers. Check the stored answer.`} n={odd.length}>{odd.map(({ q, u }) => <Row key={q.id} id={q.id}><p className="muted mt-1">{u.ok} right out of {u.n}</p></Row>)}</Part>
      <Part title="Worth improving" about="Safe to show, but could be better." n={soft.length}>{soft.slice(0, 200).map(({ q, why }) => <Row key={q.id} id={q.id}><p className="muted mt-1">{why.join(" ")}</p></Row>)}</Part>
    </div>
  );
}
