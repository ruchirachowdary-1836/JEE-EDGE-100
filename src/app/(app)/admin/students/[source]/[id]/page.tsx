import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Card, Empty, PageHeader, Stat } from "@/components/ui";
import { BarSeries } from "@/components/charts";
import { fmtDate, pct } from "@/lib/utils";
import { SUBJECT_NAME, type ReportInput } from "@/lib/report";
import { allResults, allStudents, appReport } from "@/lib/site-results";
import { StudentEditor } from "./StudentEditor";
import { activityFor } from "@/lib/study";
import { xpTotal } from "@/lib/xp";
import { hours } from "@/components/focus/format";

export const metadata = { title: "Student record" };
const RECENT = 10;

export default async function StudentRecord({ params }: { params: { source: string; id: string } }) {
  await requireUser("ADMIN");
  const s = (await allStudents()).find((x) => x.source === params.source && x.id === params.id);
  if (!s) notFound();
  const exams = (await allResults()).rows.filter((r) => r.source === s.source && r.studentRef === s.id);
  const site = s.source === "site" ? await db.siteStudent.findUnique({ where: { id: s.id } }) : null;
  const profile = s.source === "app" ? await db.studentProfile.findUnique({ where: { userId: s.id } }) : null;
  const home = site ?? await db.user.findUnique({ where: { id: s.id }, select: { city: true, state: true } });
  // chapter marks across the latest exams
  const recent = exams.slice(0, RECENT);
  const items = s.source === "site"
    ? (await db.siteResult.findMany({ where: { id: { in: recent.map((r) => r.id) } }, select: { report: true } })).flatMap((r) => (r.report as unknown as ReportInput).items)
    : (await Promise.all(recent.map((r) => appReport(r.id)))).flatMap((r) => r?.items ?? []);
  const ch = new Map<string, { subject: string; chapter: string; n: number; right: number; wrong: number }>();
  for (const i of items) {
    const k = `${i.subject}|${i.chapter}`, v = ch.get(k) ?? { subject: i.subject, chapter: i.chapter, n: 0, right: 0, wrong: 0 };
    v.n++; if (i.ok === true) v.right++; if (i.ok === false) v.wrong++; ch.set(k, v);
  }
  const weak = [...ch.values()].filter((v) => v.right < v.n).sort((a, b) => (b.n - b.right) * 4 + b.wrong - ((a.n - a.right) * 4 + a.wrong)).slice(0, 8);
  const study = s.source === "app" ? await Promise.all([
    activityFor(s.id), db.attempt.groupBy({ by: ["isCorrect"], where: { userId: s.id }, _count: true }),
    db.studyEvent.findMany({ where: { userId: s.id }, orderBy: { createdAt: "desc" }, take: 8 }),
  ]) : null;
  const answers = study?.[1].reduce((a, x) => a + x._count, 0) ?? 0, right = study?.[1].find((x) => x.isCorrect)?._count ?? 0;
  const trend = [...recent].reverse().map((r) => ({ exam: fmtDate(r.takenAt), Marks: pct(r.score, r.max) }));
  return (
    <div>
      <PageHeader eyebrow={s.source === "app" ? "Study app student" : "Public site student"} title={s.name} subtitle={`${s.rollNo ? `Roll no. ${s.rollNo} · ` : ""}Joined ${fmtDate(s.joinedAt)}${site ? ` · last seen ${fmtDate(site.lastSeenAt)}` : ""}`} actions={<Link href="/admin/students" className="btn-ghost">All students</Link>} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Exams finished" value={s.exams} /><Stat label="Average marks" value={s.average === null ? "—" : `${s.average}%`} /><Stat label="Best marks" value={s.best === null ? "—" : `${s.best}%`} /><Stat label="Last exam" value={s.lastExamAt ? fmtDate(s.lastExamAt) : "—"} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <StudentEditor
          source={s.source}
          id={s.id}
          initial={{
            name: s.name,
            email: s.email,
            phone: s.phone,
            className: s.className,
            school: s.school,
            city: home?.city ?? "",
            state: home?.state ?? "",
            joinedAt: s.joinedAt.toISOString().slice(0, 10),
            lastSeenAt: site ? site.lastSeenAt.toISOString().slice(0, 10) : "",
            examDate: profile?.examDate ? profile.examDate.toISOString().slice(0, 10) : "",
            dailyHours: String(profile?.dailyHours ?? 6),
            dailyQuestionTarget: String(profile?.dailyQuestionTarget ?? 60),
            streak: String(profile?.streak ?? 0),
            longestStreak: String(profile?.longestStreak ?? 0),
          }}
        />
        <div className="space-y-6 lg:col-span-2">
          {study && (
            <Card>
              <h2 className="h2 mb-3">Study activity</h2>
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {([["XP", xpTotal(study[0]).toLocaleString("en-IN")], ["Answers", answers ? `${answers} (${Math.round((right / answers) * 100)}% right)` : "0"], ["Topics studied", study[0].notesDone], ["Focus time", hours(study[0].focusSec)], ["Flashcards mastered", study[0].mastered], ["Streak", `${profile?.streak ?? 0} days`]] as const).map(([l, v]) => <div key={l}><dt className="muted text-xs">{l}</dt><dd className="font-display text-lg font-bold">{v}</dd></div>)}
              </dl>
              {study[2].length > 0 && <ul className="mt-4 space-y-1 border-t border-[var(--border)] pt-3 text-sm">{study[2].map((e) => <li key={e.id} className="flex justify-between gap-3"><span className="truncate">{e.label}</span><span className="muted shrink-0 text-xs">{fmtDate(e.createdAt)}</span></li>)}</ul>}
            </Card>
          )}
          <Card>
            <h2 className="h2 mb-3">All exams and marks</h2>
            {!exams.length ? <Empty title="No exam yet">Marks appear here after the first finished exam.</Empty> : (
              <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm">
                <thead><tr className="muted border-b border-[var(--border)] text-left text-xs uppercase"><th className="py-2 pr-3">Exam</th><th className="py-2 pr-3 text-right">Marks</th><th className="py-2 pr-3">Right / wrong / blank</th><th className="py-2">Date</th></tr></thead>
                <tbody>{exams.map((r) => <tr key={r.id} className="border-b border-[var(--border)] last:border-0"><td className="py-2 pr-3"><Link className="link" href={`/admin/results/${r.source}/${r.id}`}>{r.title}</Link></td><td className="whitespace-nowrap py-2 pr-3 text-right font-semibold">{r.score} / {r.max}</td><td className="py-2 pr-3">{r.correct} / {r.incorrect} / {r.unattempted}</td><td className="whitespace-nowrap py-2">{fmtDate(r.takenAt)}</td></tr>)}</tbody>
              </table></div>
            )}
          </Card>
          {trend.length > 1 && <Card><h2 className="h2 mb-2">Marks over time</h2><p className="muted mb-2 text-sm">Percentage of maximum marks, latest {trend.length} exams.</p><BarSeries data={trend} xKey="exam" bars={[{ key: "Marks", color: "#b83a55" }]} height={220} /></Card>}
          {weak.length > 0 && <Card><h2 className="h2 mb-3">Weakest chapters</h2><ul className="space-y-2 text-sm">{weak.map((v) => <li key={v.subject + v.chapter} className="flex justify-between gap-3"><span className="font-semibold">{v.chapter} <span className="muted font-normal">{SUBJECT_NAME[v.subject]}</span></span><span className="shrink-0">{v.right} right of {v.n}</span></li>)}</ul><p className="muted mt-3 text-xs">From the latest {recent.length} {recent.length === 1 ? "exam" : "exams"}.</p></Card>}
        </div>
      </div>
    </div>
  );
}
