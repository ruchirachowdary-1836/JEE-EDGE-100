import Link from "next/link";
import { Timer, FileText, PlayCircle, BarChart3 } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/config";
import { Card, PageHeader, Empty } from "@/components/ui";
import { ensureSeries } from "@/lib/series";
import { ensureTimetable, SCHEDULED } from "@/lib/timetable";
import { Schedule } from "./Schedule";
import { TestBuilder } from "./ExamClient";
import { PYQ_PAPERS } from "@/lib/pyqPapers";
import { practiceFrom, startBlock, when } from "@/lib/timetable-plan";
import { cn, fmtDate } from "@/lib/utils";

export const metadata = { title: "Exam Simulator" };

export default async function ExamsPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const user = await requireUser();
  await Promise.all([ensureSeries(), ensureTimetable()]);
  const now = new Date(), week = new Date(now.getTime() + 7 * 86400_000);
  const [mocks, attempts, chapters, settings, bankCount, scheduled] = await Promise.all([
    db.mockExam.findMany({ where: { publishStatus: "PUBLISHED", ownerId: null, NOT: [SCHEDULED, { series: "PYQ" }], OR: [{ closesAt: null }, { closesAt: { gt: now } }] }, include: { _count: { select: { items: true } }, attempts: { where: { userId: user.id }, select: { id: true, status: true } } }, orderBy: [{ closesAt: "asc" }, { title: "asc" }] }),
    db.mockAttempt.findMany({ where: { userId: user.id }, include: { mockExam: { select: { title: true, kind: true } } }, orderBy: { startedAt: "desc" }, take: 20 }),
    db.chapter.findMany({ orderBy: [{ subject: { order: "asc" } }, { order: "asc" }], select: { slug: true, name: true, subject: { select: { slug: true } }, _count: { select: { questions: { where: { publishStatus: "PUBLISHED", reserved: false, type: { in: ["MCQ", "NUMERICAL"] } } } } } } }),
    getSettings(),
    db.question.count({ where: { publishStatus: "PUBLISHED", reserved: false } }),
    db.mockExam.findMany({ where: { publishStatus: "PUBLISHED", ownerId: null, AND: { OR: [SCHEDULED, { closesAt: { lte: now } }] }, opensAt: { lte: week } }, orderBy: [{ opensAt: "asc" }, { id: "asc" }], select: { id: true, title: true, description: true, series: true, ranked: true, opensAt: true, closesAt: true, durationMin: true, attempts: { where: { userId: user.id }, orderBy: { startedAt: "desc" }, select: { id: true, status: true } } } }),
  ]);
  const p = settings.examPattern;
  const open = mocks.filter((m) => m.closesAt), full = mocks.filter((m) => !m.closesAt && m.paper !== "ADVANCED").sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true })), advanced = mocks.filter((m) => !m.closesAt && m.paper === "ADVANCED");
  const fullCount = p.sections.reduce((a, s) => a + s.mcq + s.numerical, 0);

  return (
    <div>
      <PageHeader title="Exam Simulator" subtitle="Timed tests on a screen that works like the real one." actions={<Link href="/rankings" className="btn-ghost"><BarChart3 size={16} /> Rankings</Link>} />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <Schedule list={scheduled} now={now} />
          <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="flex items-center gap-2 font-display font-semibold"><FileText size={16} className="text-electric-500" /> Past JEE Main papers as tests</h2><p className="muted text-sm">{PYQ_PAPERS.length} papers, one test for each shift, with the same timer, marks and marksheet.</p></div><Link href="/pyq" className="btn-primary shrink-0">Choose a paper</Link></Card>
          {mocks.length === 0 && <Empty title="No mock tests published yet">An administrator can assemble mocks from the question bank in the CMS.</Empty>}
          {([["Open now, with a ranking", open, "One counted attempt each. Answers and ranks appear when the test closes."], ["Full papers, JEE Main", full, `${p.name}: ${fullCount} questions, ${p.durationMin} minutes, +${p.marks.correct} for a right answer and ${p.marks.incorrectMcq} for a wrong one.`], ["JEE Advanced practice", advanced, "One paper with all four question types, marked like the 2026 paper."]] as const).map(([title, list, about]) => list.length > 0 && <section key={title} className="space-y-3 pb-3"><div><h2 className="h2">{title}</h2><p className="muted text-sm">{about}</p></div>
          {list.map((m) => { const live = m.attempts.find((a) => a.status === "IN_PROGRESS"), done = m.attempts.length > 0; return (
            <Card key={m.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2 font-display font-semibold"><FileText size={16} className="text-electric-500" /> {m.title}</div>
                <div className="muted text-sm">{m._count.items} questions, {m.durationMin} minutes{m.closesAt && `, closes ${m.closesAt.toLocaleString("en-IN", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}`}</div>
                {m.description && <p className="muted mt-1 text-xs">{m.description}</p>}
              </div>
              {m.opensAt && m.opensAt > now ? <span className="muted shrink-0 text-sm">Opens {fmtDate(m.opensAt)}</span> : !live && startBlock(m, done, now) ? <span className="flex shrink-0 flex-col gap-1 sm:items-end"><Link href={`/exams/${m.attempts[0].id}/result`} className="btn-ghost"><BarChart3 size={15} /> See result</Link><span className="muted text-xs">Practice opens {when(practiceFrom(m.closesAt!))}</span></span> : <Link href={live ? `/exams/${live.id}` : `/exam-check/${m.id}`} className={cn("shrink-0", done && !live ? "btn-ghost" : "btn-primary")}><PlayCircle size={16} /> {live ? "Resume" : done ? "Take again" : "Start"}</Link>}
            </Card>
          ); })}</section>)}
          {bankCount < fullCount && (
            <p className="muted text-xs">A full {fullCount}-question mock needs at least {p.sections.map((s) => `${s.mcq + s.numerical} ${s.subject}`).join(", ")} published questions. The bank currently has {bankCount} questions in total, so only shortened mocks are offered.</p>
          )}

          <h2 className="h2 pt-4">Your attempts</h2>
          {attempts.length === 0 ? <p className="muted text-sm">No attempts yet.</p> : (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead><tr className="muted border-b border-[var(--border)] text-left text-xs uppercase"><th className="p-3">Test</th><th className="p-3">Started</th><th className="p-3">Score</th><th className="p-3"></th></tr></thead>
                <tbody>
                  {attempts.map((a) => (
                    <tr key={a.id} className="border-b border-[var(--border)] last:border-0">
                      <td className="p-3 font-medium">{a.mockExam.title}</td>
                      <td className="muted p-3">{fmtDate(a.startedAt)}</td>
                      <td className="p-3 font-semibold">{a.status === "SUBMITTED" ? a.score ?? "…" : <span className="chip bg-amber-500/10 text-amber-600">in progress</span>}</td>
                      <td className="p-3 text-right">
                        {a.status === "SUBMITTED"
                          ? <Link href={`/exams/${a.id}/result`} className="btn-ghost !py-1 text-xs"><BarChart3 size={14} /> Analysis</Link>
                          : <Link href={`/exams/${a.id}`} className="btn-primary !py-1 text-xs"><PlayCircle size={14} /> Resume</Link>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="min-w-0">
          <Card>
            <h2 className="h2 mb-1 flex items-center gap-2"><Timer size={18} className="text-violet-500" /> Build a test</h2>
            <p className="muted mb-4 text-sm">Chapter-wise tests, timed PYQ tests or a mixed set — drawn at random from published questions.</p>
            <TestBuilder
              chapters={chapters.map((c) => ({ slug: c.slug, name: c.name, subject: c.subject.slug, count: c._count.questions }))}
              initialChapter={searchParams.chapter}
              initialSource={searchParams.pyq ? "PYQ" : "ANY"}
              initialYear={searchParams.year ? Number(searchParams.year) : undefined}
              initialSubject={searchParams.subject}
            />
          </Card>
        </div>
      </div>
    </div>
  );
}
