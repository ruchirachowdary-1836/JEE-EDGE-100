import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { estimate, ESTIMATE_BASIS, ESTIMATE_NOTE } from "@/lib/percentile";
import { answersOpen, answerText, chapterLabel, fileResults, settleIfExpired, type ExamSummary } from "@/lib/exam";
import { Card, PageHeader, Stat } from "@/components/ui";
import { BarSeries } from "@/components/charts";
import { SUBJECT_META, sectionName, fmtDuration, fmtDate, MISTAKE_LABELS } from "@/lib/utils";
import { DownloadMarksheet } from "@/components/DownloadMarksheet";
import { appReport } from "@/lib/site-results";
import { fullStatement } from "@/lib/statement";
import { ResultReview } from "./ResultReview";

export const metadata = { title: "Test analysis" };

export default async function ResultPage({ params }: { params: { id: string } }) {
  const user = await requireUser();
  await settleIfExpired(params.id);
  const attempt = await db.mockAttempt.findUnique({
    where: { id: params.id },
    include: {
      mockExam: { include: { items: { orderBy: { order: "asc" }, include: { question: { include: { options: { orderBy: { order: "asc" } }, chapter: true, passage: true } } } } } },
      responses: true,
      events: { where: { kind: { in: ["TAB_HIDDEN", "WINDOW_BLUR"] } }, select: { id: true } },
    },
  });
  if (!attempt || attempt.userId !== user.id) notFound();
  if (attempt.status !== "SUBMITTED") redirect(`/exams/${attempt.id}`);
  const s = attempt.summary as ExamSummary | null;
  if (!s) return <Card>Scoring in progress — refresh in a moment.</Card>;
  const open = answersOpen(attempt.mockExam);
  if (open && !attempt.filedAt) await fileResults(attempt.id);
  const resp = new Map(attempt.responses.map((r) => [r.questionId, r]));
  const report = await appReport(attempt.id, user.id);
  const subjects = Object.entries(s.perSubject);
  const catCounts: Record<string, number> = {};
  attempt.responses.forEach((r) => { if (r.mistakeCategory) catCounts[r.mistakeCategory] = (catCounts[r.mistakeCategory] ?? 0) + 1; });
  const timeData = attempt.mockExam.items.map((it, i) => ({ q: `${i + 1}`, seconds: resp.get(it.questionId)?.timeSpentSec ?? 0 }));

  const est = estimate(s);
  return (
    <div>
      <PageHeader eyebrow={`Submitted ${attempt.submittedAt ? fmtDate(attempt.submittedAt) : ""}`} title={attempt.mockExam.title} subtitle="Every mark, every minute and every mistake — read the analysis before taking the next test."
        actions={<>{report && <DownloadMarksheet report={report} />}<Link href="/mistakes" className="btn-ghost">Mistake notebook</Link><Link href="/exams" className="btn-ghost">All tests</Link>{attempt.mockExam.ranked && <Link href={`/rankings/${attempt.mockExamId}`} className="btn-primary">Ranking</Link>}</>} />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Stat label="Total marks" value={`${s.score} / ${s.max}`} />
        <Stat label="Correct" value={<span className="text-emerald-500">{s.correct}</span>} />
        <Stat label="Incorrect" value={<span className="text-rose-500">{s.incorrect}</span>} />
        <Stat label="Unattempted" value={s.unattempted} />
        <Stat label="Accuracy" value={`${s.accuracy}%`} hint={`time used ${fmtDuration(s.timeSec)}`} />
      </div>

      {est && (
        <Card className="mt-6">
          <h2 className="h2">Percentile and rank card</h2>
          <p className="muted text-sm">If you had scored these marks in JEE Main 2026.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--border)] p-4"><div className="muted text-sm">Estimated percentile</div><div className="font-display text-3xl font-bold">{est.percentile}</div><div className="muted mt-1 text-xs">{est.percentileRange}</div></div>
            <div className="rounded-xl border border-[var(--border)] p-4"><div className="muted text-sm">Estimated All India Rank</div><div className="font-display text-3xl font-bold">{est.rank}</div><div className="muted mt-1 text-xs">{est.rankRange}</div></div>
          </div>
          <div className="mt-4 overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="muted border-b border-[var(--border)] text-left text-xs"><th className="py-2 pr-3">JEE Advanced cutoff, 2026</th><th className="pr-3">Percentile</th><th className="pr-3">Marks (about)</th><th>This paper</th></tr></thead>
            <tbody>{est.cutoffs.map((c) => <tr key={c.category} className="border-b border-[var(--border)] last:border-0"><td className="py-2 pr-3 font-semibold">{c.category}</td><td className="pr-3">{Number(c.percentile).toFixed(2)}</td><td className="pr-3">{c.marks}</td><td className={c.cleared ? "text-emerald-500" : "text-rose-500"}>{c.cleared ? "Above cutoff" : `${c.short} marks short`}</td></tr>)}</tbody>
          </table></div>
          <p className="muted mt-3 text-xs">{ESTIMATE_NOTE}</p>
          <details className="muted mt-1 text-xs"><summary className="cursor-pointer">Where these figures come from</summary><p className="mt-1">{ESTIMATE_BASIS}</p></details>
        </Card>
      )}

      {attempt.mode !== "PROCTORED" && attempt.events.length > 0 && <p className="muted mt-4 text-sm">You left the test page {attempt.events.length} {attempt.events.length === 1 ? "time" : "times"} during this test. This is for your information only and did not change your marks. In the exam hall you cannot leave the screen, so try the next one in one go.</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="h2 mb-3">Subject-wise</h2>
          <div className="space-y-3">
            {subjects.map(([slug, v]) => (
              <div key={slug} className="rounded-xl border border-[var(--border)] p-3">
                <div className="flex items-center justify-between font-semibold"><span style={{ color: SUBJECT_META[slug]?.color }}>{sectionName(slug)}</span><span>{v.score} / {v.max}</span></div>
                <div className="muted mt-1 text-xs">✓ {v.correct} · ✗ {v.incorrect} · — {v.unattempted} · {fmtDuration(v.timeSec)}</div>
              </div>
            ))}
          </div>
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="h2 mb-2">Marks by subject</h2>
          <BarSeries data={subjects.map(([slug, v]) => ({ subject: sectionName(slug), Correct: v.correct, Incorrect: v.incorrect, Unattempted: v.unattempted }))} xKey="subject"
            bars={[{ key: "Correct", color: "#10b981" }, { key: "Incorrect", color: "#f43f5e" }, { key: "Unattempted", color: "#94a3b8" }]} />
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="h2 mb-3">Chapter-wise performance</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="muted border-b border-[var(--border)] text-left text-xs uppercase"><th className="py-2">Chapter</th><th>✓</th><th>✗</th><th>—</th><th className="text-right">Marks</th></tr></thead>
              <tbody>{s.perChapter.map((c) => (
                <tr key={`${c.subject}-${c.chapter}`} className="border-b border-[var(--border)] last:border-0"><td className="py-2">{c.slug ? <Link className="hover:underline" href={`/chapter/${c.slug}`}>{c.chapter}</Link> : c.chapter}</td><td className="text-emerald-500">{c.correct}</td><td className="text-rose-500">{c.incorrect}</td><td>{c.unattempted}</td><td className="text-right font-semibold">{c.score}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
        <Card>
          <h2 className="h2 mb-2">Time spent per question (seconds)</h2>
          <BarSeries data={timeData} xKey="q" bars={[{ key: "seconds", color: "#b83a55" }]} height={220} />
          <div className="mt-3">
            <div className="mb-1 text-xs font-bold uppercase">Mistake classification</div>
            {Object.keys(catCounts).length === 0 ? <p className="muted text-xs">Classify your wrong answers below to see the breakdown.</p> : (
              <div className="flex flex-wrap gap-2">{Object.entries(catCounts).map(([k, v]) => <span key={k} className="chip bg-rose-500/10 text-rose-600">{MISTAKE_LABELS[k]}: {v}</span>)}</div>
            )}
          </div>
        </Card>
      </div>

      <h2 className="h2 mb-3 mt-8">Detailed answer review</h2>
      {!open && <Card><strong>Answers and solutions open on {attempt.mockExam.closesAt!.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}.</strong><p className="muted mt-1 text-sm">Other students can still start this test, so its answers stay closed until then. Your wrong answers will reach the Mistake Notebook at the same time.</p></Card>}
      {open && <ResultReview attemptId={attempt.id} items={attempt.mockExam.items.map((it, i) => {
        const r = resp.get(it.questionId);
        const q = it.question;
        const t = answerText(q, r);
        return {
          n: i + 1, questionId: q.id, section: it.section, chapter: chapterLabel(q), type: q.type, statement: fullStatement(q),
          options: q.options.map((o) => ({ label: o.label, text: o.text, isCorrect: o.isCorrect, explanation: o.explanation, chosen: q.type === "MULTIPLE" ? !!r?.selectedOptionIds.includes(o.id) : o.id === r?.selectedOptionId })),
          matchLists: q.matchLists,
          yourAnswer: q.type === "NUMERICAL" ? t.yours : t.yours?.match(/\([A-Z1-4]\)/g)?.slice(0, q.type === "MULTIPLE" ? 9 : 1).join(", ") ?? null,
          correctAnswer: q.bonus || q.type === "NUMERICAL" ? t.right : q.options.filter((o) => o.isCorrect).map((o) => `(${o.label})`).join(q.type === "MCQ" ? " or " : ", "),
          isCorrect: r?.isCorrect ?? null, marks: r?.marks ?? 0, timeSec: r?.timeSpentSec ?? 0, category: r?.mistakeCategory ?? null,
          solution: q.solution, concept: q.conceptTested, formula: q.formulaUsed, mistakes: q.commonMistakes,
        };
      })} />}
    </div>
  );
}
