import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { answersOpen, type MockPattern } from "@/lib/exam";
import { maxMarks } from "@/lib/scoring";
import { distribution, rankingFor, subjectRank } from "@/lib/series";
import { Card, Empty, PageHeader, Stat } from "@/components/ui";
import { BarSeries } from "@/components/charts";
import { cn, fmtDuration, SUBJECT_META } from "@/lib/utils";

export const metadata = { title: "Test ranking" };

export default async function TestRanking({ params }: { params: { id: string } }) {
  const user = await requireUser();
  const mock = await db.mockExam.findFirst({ where: { id: params.id, ranked: true, publishStatus: "PUBLISHED" }, include: { items: { select: { section: true, question: { select: { type: true } } } } } });
  if (!mock) notFound();
  const open = answersOpen(mock), rows = await rankingFor(mock.id);
  const me = rows.find((r) => r.userId === user.id);
  const max = mock.items.reduce((a, i) => a + maxMarks(i.question.type, mock.pattern as unknown as MockPattern), 0);
  const subjects = [...new Set(mock.items.map((i) => i.section))];
  const scores = rows.map((r) => r.score), mean = scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : 0;
  const top = rows.slice(0, 50), shown = me && !top.includes(me) ? [...top, me] : top;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Ranking" title={mock.title} subtitle={`${rows.length} ${rows.length === 1 ? "participant" : "participants"}. Students of this site only, so this is not an All India Rank or an NTA percentile.`} actions={<><Link href="/rankings" className="btn-ghost">All rankings</Link>{me && <Link href={`/exams/${me.attemptId}/result`} className="btn-ghost">My result</Link>}</>} />
      {!open ? (
        <Empty title="The ranking opens when the test closes">Results stay hidden until {mock.closesAt!.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}, so late starters get the same chance.</Empty>
      ) : !rows.length ? <Empty title="Nobody has finished this test yet" /> : (
        <>
          {me && <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <Stat label="Your rank" value={me.rank} hint={`of ${rows.length}`} />
            <Stat label="Percentile" value={me.percentile} hint="among participants" />
            <Stat label="Marks" value={`${me.score} / ${max}`} hint={`average ${mean}`} />
            <Stat label="Accuracy" value={`${me.accuracy}%`} hint={`${me.attempted} of ${mock.items.length} attempted`} />
            <Stat label="Time" value={fmtDuration(me.usedSec)} />
          </div>}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2"><h2 className="h2 mb-2">How marks were spread</h2><BarSeries data={distribution(scores, max)} xKey="range" bars={[{ key: "students", name: "Students", color: "#2b8cff" }]} height={220} /></Card>
            <Card><h2 className="h2 mb-3">Subject rank</h2>{me ? <ul className="space-y-3 text-sm">{subjects.map((s) => <li key={s} className="flex items-center justify-between"><span style={{ color: SUBJECT_META[s]?.color }} className="font-semibold">{SUBJECT_META[s]?.name ?? s}</span><span><strong>{subjectRank(rows, s, user.id)}</strong> <span className="muted">of {rows.length}, {me.perSubject[s]?.score ?? 0} marks</span></span></li>)}</ul> : <p className="muted text-sm">You have no ranked attempt in this test.</p>}</Card>
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead><tr className="muted border-b border-[var(--border)] text-left text-xs"><th className="p-3">Rank</th><th className="p-3">Student</th><th className="p-3">Marks</th><th className="p-3">Accuracy</th><th className="p-3">Attempted</th><th className="p-3">Time</th></tr></thead>
              <tbody>{shown.map((r) => <tr key={r.attemptId} className={cn("border-b border-[var(--border)] last:border-0", r.userId === user.id && "bg-electric-500/10 font-semibold")}><td className="p-3">{r.rank}</td><td className="p-3">{r.name}{r.userId === user.id && " (you)"}{r.mode === "PROCTORED" && <span className="muted ml-2 text-xs font-normal">camera-checked</span>}</td><td className="p-3">{r.score}</td><td className="p-3">{r.accuracy}%</td><td className="p-3">{r.attempted}</td><td className="p-3">{fmtDuration(r.usedSec)}</td></tr>)}</tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
