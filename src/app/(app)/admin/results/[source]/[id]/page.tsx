import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, PageHeader, Stat } from "@/components/ui";
import { DownloadMarksheet } from "@/components/DownloadMarksheet";
import { advice, analyse, chapterAction, mins, SUBJECT_NAME } from "@/lib/report";
import { allResults, appReport, siteReport } from "@/lib/site-results";
import { fmtDate, SUBJECT_META } from "@/lib/utils";

export const metadata = { title: "Student result" };

export default async function ResultDetail({ params }: { params: { source: string; id: string } }) {
  await requireUser("ADMIN");
  const site = params.source === "site" ? await siteReport(params.id) : null;
  const report = site?.report ?? (params.source === "app" ? await appReport(params.id) : null);
  if (!report) notFound();
  const a = analyse(report);
  const { rows } = await allResults();
  const ref = rows.find((r) => r.source === params.source && r.id === params.id)?.studentRef;
  const history = rows.filter((r) => r.source === params.source && r.studentRef === ref);
  const c = report.candidate;
  const details = [["Class", c.className], ["School / coaching", c.school], ["City / state", [c.city, c.state].filter(Boolean).join(", ")], ["Email", c.email], ["Phone", c.phone]].filter(([, v]) => v);
  return (
    <div>
      <PageHeader eyebrow={report.title} title={c.name} subtitle={fmtDate(new Date(report.takenAt))} actions={<><Link href="/admin/results" className="btn-ghost">All students</Link><DownloadMarksheet report={report} /></>} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Marks" value={`${report.score} / ${report.max}`} hint={a.band.label} />
        <Stat label="Accuracy" value={a.attempted ? `${a.accuracy}%` : "—"} hint={`${report.correct} right, ${report.incorrect} wrong`} />
        <Stat label="Attempted" value={`${a.attemptRate}%`} hint={`${report.unattempted} left blank`} />
        <Stat label="Time used" value={mins(report.usedSec)} hint={`of ${mins(report.durationSec)}`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Card><h2 className="h2 mb-3">Details</h2>{details.length ? <dl className="space-y-2 text-sm">{details.map(([k, v]) => <div key={k}><dt className="muted text-xs">{k}</dt><dd className="break-words font-medium">{v}</dd></div>)}</dl> : <p className="muted text-sm">No extra details given.</p>}</Card>
          <Card><h2 className="h2 mb-3">All exams by this student</h2><ul className="space-y-2 text-sm">{history.map((h) => <li key={h.id} className="flex justify-between gap-3"><Link className={h.id === params.id ? "font-semibold" : "link"} href={`/admin/results/${h.source}/${h.id}`}>{h.title}</Link><span className="shrink-0 font-semibold">{h.score}/{h.max}</span></li>)}</ul></Card>
          {ref && <Link className="btn-ghost" href={`/admin/students/${params.source}/${ref}`}>Open student record</Link>}
        </div>
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="h2 mb-3">Subject-wise marks</h2>
            <div className="grid gap-3 sm:grid-cols-3">{a.subjects.map((s) => <div key={s.slug} className="rounded-xl border border-[var(--border)] p-3 text-sm"><div className="font-semibold" style={{ color: SUBJECT_META[s.slug].color }}>{s.name}</div><div className="text-xl font-bold">{s.score} / {s.max}</div><div className="muted text-xs">{s.correct} right, {s.incorrect} wrong, {s.unattempted} blank{s.sec ? ` · ${mins(s.sec)}` : ""}</div></div>)}</div>
            <ul className="mt-4 list-disc space-y-1 pl-5 text-sm">{advice(report, a).map((t) => <li key={t}>{t}</li>)}</ul>
          </Card>
          <Card>
            <h2 className="h2 mb-3">Chapters to work on</h2>
            {a.priority.length === 0 ? <p className="muted text-sm">No marks lost in this exam.</p> : <ul className="space-y-3 text-sm">{a.priority.slice(0, 8).map((v) => <li key={v.subject + v.chapter}><div className="flex justify-between gap-3 font-semibold"><span>{v.chapter} <span className="muted font-normal">{SUBJECT_NAME[v.subject]}</span></span><span className="shrink-0 text-rose-500">{v.lost} marks lost</span></div><p className="muted">{chapterAction(v)}</p></li>)}</ul>}
          </Card>
        </div>
      </div>
    </div>
  );
}
