import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ensureSeries, rankingFor } from "@/lib/series";
import { Card, Empty, PageHeader } from "@/components/ui";
import { LineSeries } from "@/components/charts";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Rankings" };

export default async function Rankings() {
  const user = await requireUser();
  await ensureSeries();
  const now = new Date();
  const [tests, mine] = await Promise.all([
    db.mockExam.findMany({ where: { ranked: true, publishStatus: "PUBLISHED", attempts: { some: { status: "SUBMITTED", rankEligible: true } } }, orderBy: [{ closesAt: { sort: "desc", nulls: "first" } }], take: 40, include: { _count: { select: { attempts: { where: { status: "SUBMITTED", rankEligible: true } } } } } }),
    db.mockAttempt.findMany({ where: { userId: user.id, rankEligible: true, status: "SUBMITTED" }, orderBy: { startedAt: "desc" }, take: 20, include: { mockExam: { select: { id: true, title: true, closesAt: true } } } }),
  ]);
  const history = (await Promise.all(mine.filter((a) => !a.mockExam.closesAt || a.mockExam.closesAt <= now).map(async (a) => {
    const rows = await rankingFor(a.mockExam.id), me = rows.find((r) => r.userId === user.id);
    return me ? { id: a.mockExam.id, title: a.mockExam.title, date: a.startedAt, rank: me.rank, of: rows.length, percentile: me.percentile, score: me.score } : null;
  }))).filter((x) => x !== null);
  return (
    <div className="space-y-6">
      <PageHeader title="Rankings" subtitle="How you did among the students who took the same test on this site." actions={<Link href="/exams" className="btn-primary">Open tests</Link>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="h2 mb-3">Your rank history</h2>
          {history.length ? (
            <>
              {history.length > 1 && <LineSeries data={[...history].reverse().map((h) => ({ name: fmtDate(h.date), percentile: h.percentile }))} xKey="name" lines={[{ key: "percentile", name: "Percentile among participants", color: "#b83a55" }]} yMax={100} height={200} />}
              <ul className="mt-3 divide-y divide-[var(--border)] text-sm">{history.map((h) => <li key={h.id}><Link href={`/rankings/${h.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:underline"><span className="min-w-0 truncate">{h.title}</span><span className="shrink-0"><strong>Rank {h.rank}</strong> <span className="muted">of {h.of}</span></span></Link></li>)}</ul>
            </>
          ) : <p className="muted text-sm">Finish an open test on your first try and your rank will appear here after it closes.</p>}
        </Card>
        <Card>
          <h2 className="h2 mb-3">How this works</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm">
            <li>Only your first attempt counts, and only if you start while the test is open.</li>
            <li>Marks come first, then accuracy, then less time used.</li>
            <li>Percentile is the share of participants with marks equal to yours or lower.</li>
            <li>The group is students of this site, often a small one. This is not an All India Rank or an NTA percentile and cannot be turned into one.</li>
          </ul>
        </Card>
      </div>
      <Card>
        <h2 className="h2 mb-3">Tests with a ranking</h2>
        {tests.length ? <ul className="divide-y divide-[var(--border)] text-sm">{tests.map((t) => (
          <li key={t.id}><Link href={`/rankings/${t.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:underline"><span className="font-semibold">{t.title}</span><span className="muted">{t._count.attempts} {t._count.attempts === 1 ? "participant" : "participants"} · {!t.closesAt ? "always open" : t.closesAt > now ? `closes ${fmtDate(new Date(t.closesAt.getTime() - 1))}` : `closed ${fmtDate(new Date(t.closesAt.getTime() - 1))}`}</span></Link></li>
        ))}</ul> : <Empty title="No rankings yet">A ranking appears once a student finishes an open test.</Empty>}
      </Card>
    </div>
  );
}
