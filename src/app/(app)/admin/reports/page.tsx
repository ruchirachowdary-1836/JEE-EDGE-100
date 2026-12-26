import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { REPORT_REASONS } from "@/lib/report-reasons";
import { Card, Empty, PageHeader } from "@/components/ui";
import { Rich } from "@/components/Rich";
import { fmtDate } from "@/lib/utils";
import { CloseReport } from "./CloseReport";

export const metadata = { title: "Admin · Question reports" };

export default async function QuestionReports() {
  await requireUser("ADMIN");
  const [open, closed] = await Promise.all([
    db.questionReport.findMany({ where: { status: "OPEN" }, orderBy: { createdAt: "asc" }, take: 200, include: { user: { select: { id: true, name: true } }, question: { select: { id: true, statement: true, publishStatus: true, chapter: { select: { name: true } } } } } }),
    db.questionReport.findMany({ where: { status: { not: "OPEN" } }, orderBy: { handledAt: "desc" }, take: 15, include: { question: { select: { id: true, chapter: { select: { name: true } } } } } }),
  ]);
  const by = new Map<string, typeof open>();
  for (const r of open) by.set(r.questionId, [...(by.get(r.questionId) ?? []), r]);
  return (
    <div className="space-y-8">
      <PageHeader title="Question reports" subtitle="Problems students found. Closing a report tells everyone who sent it." />
      {!by.size ? <Empty title="No open reports" /> : <div className="space-y-4">{[...by].sort((a, b) => b[1].length - a[1].length).map(([id, rs]) => (
        <Card key={id}>
          <p className="muted mb-2 text-xs">{rs[0].question.chapter.name} · {rs.length} {rs.length === 1 ? "report" : "reports"}{rs[0].question.publishStatus !== "PUBLISHED" && " · not published now"} · <Link href={`/admin/questions/${id}`} className="link">Edit the question</Link></p>
          <Rich text={rs[0].question.statement.slice(0, 900)} className="text-sm" />
          <ul className="mt-3 space-y-1 rounded-xl bg-[var(--surface-2)] p-3 text-sm">{rs.map((r) => <li key={r.id}><Link href={`/admin/students/app/${r.user.id}`} className="font-semibold hover:underline">{r.user.name}</Link>, {fmtDate(r.createdAt)}: {REPORT_REASONS[r.reason as keyof typeof REPORT_REASONS] ?? r.reason}{r.detail && `. ${r.detail}`}</li>)}</ul>
          <CloseReport id={id} />
        </Card>))}</div>}
      <section><h2 className="h2 mb-3">Closed lately</h2>{closed.length ? <ul className="card divide-y divide-[var(--border)] text-sm">{closed.map((r) => <li key={r.id} className="flex flex-wrap justify-between gap-2 p-3"><Link href={`/admin/questions/${r.question.id}`} className="link">{r.question.chapter.name}</Link><span className="muted">{r.status === "FIXED" ? "Corrected" : "No mistake found"}, {r.handledAt && fmtDate(r.handledAt)}, {r.handledBy}</span></li>)}</ul> : <p className="muted text-sm">None yet.</p>}</section>
    </div>
  );
}
