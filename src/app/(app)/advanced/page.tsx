import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/config";
import { accessFor } from "@/lib/entitlements";
import { isAdvancedWork } from "@/lib/readiness-server";
import { TYPE_LABEL, type QType } from "@/lib/advanced";
import { Empty, PageHeader, Stat } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import { ArenaStart } from "./ArenaStart";

export const metadata = { title: "Advanced Arena" };

export default async function AdvancedArena() {
  const user = await requireUser();
  const [settings, access, counts, whole, paras, answers, papers] = await Promise.all([
    getSettings(), accessFor(user.id),
    db.question.groupBy({ by: ["type"], where: { publishStatus: "PUBLISHED", reserved: false }, _count: true }),
    db.question.findMany({ where: { publishStatus: "PUBLISHED", reserved: false, type: "NUMERICAL", numericalAnswer: { not: null } }, select: { numericalAnswer: true } }),
    db.question.count({ where: { publishStatus: "PUBLISHED", reserved: false, passageId: { not: null } } }),
    db.attempt.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 500, select: { isCorrect: true, question: { select: { level: true, type: true, exam: true } } } }),
    db.mockAttempt.findMany({ where: { userId: user.id, status: "SUBMITTED", mockExam: { paper: "ADVANCED" } }, orderBy: { submittedAt: "desc" }, take: 6, select: { id: true, score: true, summary: true, submittedAt: true, mockExam: { select: { title: true } } } }),
  ]);
  if (user.role !== "ADMIN" && !access.can("ADVANCED_ARENA")) return <Empty title="Premium access needed">The Advanced Arena is part of premium access on this site.</Empty>;
  const mine = answers.filter((a) => isAdvancedWork(a.question)), right = mine.filter((a) => a.isCorrect).length;
  const n = Object.fromEntries(counts.map((c) => [c.type, c._count])) as Record<string, number>, t = settings.advancedPattern.types;
  return (
    <div>
      <PageHeader title="Advanced Arena" subtitle="Timed challenges in JEE Advanced formats, with marks for each type and part marks." actions={<Link href="/practice?exam=ADVANCED" className="btn-ghost">Practise without a clock</Link>} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Advanced answers" value={mine.length} hint="of your last 500 answers" /><Stat label="Accuracy" value={mine.length ? `${Math.round((right / mine.length) * 100)}%` : "–"} /><Stat label="Challenges done" value={papers.length} hint="last six shown below" /><Stat label="Paragraph questions" value={paras} hint="in the bank" /></div>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <ArenaStart have={{ MCQ: n.MCQ ?? 0, MULTIPLE: n.MULTIPLE ?? 0, NUMERICAL: n.NUMERICAL ?? 0, INTEGER: whole.filter((q) => Number.isInteger(q.numericalAnswer)).length, MATCH: n.MATCH ?? 0, PARAGRAPH: paras }} />
        <div className="space-y-6">
          <section className="card card-pad"><h2 className="h2 mb-3">Marks used here</h2><dl className="space-y-2 text-sm">{(Object.keys(t) as QType[]).map((k) => <div key={k} className="flex justify-between gap-3"><dt>{TYPE_LABEL[k]}</dt><dd className="font-semibold">+{t[k].correct}, wrong {t[k].wrong}{k === "MULTIPLE" && ", part marks"}</dd></div>)}</dl><p className="muted mt-3 text-xs">{settings.advancedPattern.source} The scheme changes between years: go by the instructions on the paper.</p></section>
          <section className="card card-pad"><h2 className="h2 mb-3">Your recent challenges</h2>{papers.length ? <ul className="space-y-2 text-sm">{papers.map((p) => <li key={p.id}><Link href={`/exams/${p.id}/result`} className="flex justify-between gap-3 hover:underline"><span>{p.mockExam.title}<span className="muted block text-xs">{fmtDate(p.submittedAt!)}</span></span><strong className="shrink-0">{p.score} / {(p.summary as { max?: number } | null)?.max ?? "–"}</strong></Link></li>)}</ul> : <p className="muted text-sm">None yet.</p>}</section>
        </div>
      </div>
    </div>
  );
}
