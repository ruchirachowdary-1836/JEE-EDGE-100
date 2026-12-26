import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader, ProgressBar } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import { SetBuilder } from "./SetBuilder";

export const metadata = { title: "Adaptive Practice" };

export default async function Practice({ searchParams: p }: { searchParams: { subject?: string; chapter?: string; topic?: string; exam?: string; type?: string } }) {
  const user = await requireUser();
  const [chapters, sets, total] = await Promise.all([
    db.chapter.findMany({ orderBy: [{ subject: { order: "asc" } }, { order: "asc" }], select: { slug: true, name: true, subject: { select: { slug: true } }, topics: { orderBy: { order: "asc" }, select: { slug: true, name: true } } } }),
    db.practiceSet.findMany({ where: { userId: user.id }, orderBy: { startedAt: "desc" }, take: 8 }),
    db.question.count({ where: { publishStatus: "PUBLISHED", reserved: false } }),
  ]);
  const done = await db.attempt.findMany({ where: { userId: user.id, setId: { in: sets.map((s) => s.id) } }, distinct: ["setId", "questionId"], select: { setId: true, questionId: true } });
  return (
    <div>
      <PageHeader title="Adaptive Practice" subtitle={`Build a set from ${total} questions. Adaptive sets follow your topic scores: simpler questions where you are struggling, harder ones where you are ready.`} />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <SetBuilder chapters={chapters.map((c) => ({ slug: c.slug, name: c.name, subject: c.subject.slug, topics: c.topics }))} start={p} />
        <section className="card card-pad">
          <h2 className="h2 mb-3">Your recent sets</h2>
          {sets.length ? <ul className="space-y-3">{sets.map((s) => { const n = done.filter((d) => d.setId === s.id).length, over = !!s.finishedAt || (!!s.durationMin && s.startedAt.getTime() + s.durationMin * 60_000 < Date.now()); return (
            <li key={s.id}><Link href={`/practice/${s.id}`} className="block rounded-xl border border-[var(--border)] p-3 text-sm transition hover:border-electric-500"><span className="block font-semibold">{s.title}</span><span className="muted mb-2 block text-xs">{fmtDate(s.startedAt)} · {n} of {s.questionIds.length} answered{over ? " · finished" : ""}</span><ProgressBar value={Math.round((n / Math.max(1, s.questionIds.length)) * 100)} /></Link></li>); })}</ul>
            : <p className="muted text-sm">Sets you build are kept here, so you can stop and come back.</p>}
        </section>
      </div>
    </div>
  );
}
