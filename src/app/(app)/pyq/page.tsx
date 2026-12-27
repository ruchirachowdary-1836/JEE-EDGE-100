import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { QUESTION_PUBLIC_SELECT } from "@/lib/questions";
import { Empty, PageHeader } from "@/components/ui";
import { PyqList } from "./PyqList";
import { ChapterTrend } from "./ChapterTrend";
import { Insights } from "./Insights";
import { PyqFilters } from "./PyqFilters";
import { PaperLibrary, type PaperTest } from "./PaperLibrary";
import { paperMockId, PYQ_PAPERS } from "@/lib/pyqPapers";

export const metadata = { title: "PYQ Library" };

const PAGE = 20;

export default async function PyqPage({ searchParams }: { searchParams: Record<string, string | undefined> }) {
  const user = await requireUser();
  const { year, subject, chapter, difficulty, status, session, shift } = searchParams;
  const page = Math.max(1, Number(searchParams.page) || 1);

  const where: Prisma.QuestionWhereInput = { source: "PYQ", publishStatus: "PUBLISHED", reserved: false };
  if (year) where.pyqYear = Number(year);
  if (subject) where.subject = { slug: subject };
  if (chapter) where.chapter = { slug: chapter };
  if (difficulty) where.difficulty = difficulty as Prisma.QuestionWhereInput["difficulty"];
  if (session) where.pyqSession = session;
  if (shift) where.pyqShift = shift;
  if (status === "unsolved") where.attempts = { none: { userId: user.id } };
  if (status === "attempted") where.attempts = { some: { userId: user.id } };
  if (status === "incorrect") where.mistakes = { some: { userId: user.id, resolved: false } };
  if (status === "bookmarked") {
    const bms = await db.bookmark.findMany({ where: { userId: user.id, itemType: "QUESTION" }, select: { itemId: true } });
    where.id = { in: bms.map((b) => b.itemId) };
  }

  const [total, questions, totalAll, byYear, chapters, bookmarks, papers] = await Promise.all([
    db.question.count({ where }),
    db.question.findMany({ where, select: QUESTION_PUBLIC_SELECT, orderBy: [{ pyqYear: "desc" }, { pyqDate: "desc" }, { id: "asc" }], skip: (page - 1) * PAGE, take: PAGE }),
    db.question.count({ where: { source: "PYQ", publishStatus: "PUBLISHED", reserved: false } }),
    db.question.groupBy({ by: ["pyqYear"], where: { source: "PYQ", publishStatus: "PUBLISHED", reserved: false }, _count: true }),
    db.chapter.findMany({ orderBy: [{ subject: { order: "asc" } }, { order: "asc" }], select: { slug: true, name: true, subject: { select: { slug: true } } } }),
    db.bookmark.findMany({ where: { userId: user.id, itemType: "QUESTION" }, select: { itemId: true } }),
    db.question.groupBy({ by: ["pyqYear", "pyqSession", "pyqShift"], where: { source: "PYQ", publishStatus: "PUBLISHED", reserved: false }, _count: true, orderBy: [{ pyqYear: "desc" }] }),
  ]);
  // one test per shift: what this student has done with each
  const [tests, tries] = await Promise.all([
    db.mockExam.findMany({ where: { series: "PYQ", publishStatus: "PUBLISHED" }, select: { id: true, reviewStatus: true } }),
    db.mockAttempt.findMany({ where: { userId: user.id, mockExam: { series: "PYQ" } }, orderBy: { startedAt: "desc" }, select: { id: true, mockExamId: true, status: true, score: true, endsAt: true, summary: true } }),
  ]);
  const state: Record<string, PaperTest> = Object.fromEntries(tests.map((t) => {
    const mine = tries.filter((a) => a.mockExamId === t.id), last = mine.find((a) => a.status === "SUBMITTED"), live = mine.find((a) => a.status === "IN_PROGRESS");
    return [t.id, { ownKey: t.reviewStatus !== "VERIFIED", live: live?.id ?? null, last: last ? { id: last.id, score: last.score ?? 0, max: (last.summary as { max?: number } | null)?.max ?? 300 } : null }];
  }));
  // only years that have something to open
  const years = [...new Set([...PYQ_PAPERS.map((p) => p.year), ...byYear.flatMap((y) => y.pyqYear ?? [])])].sort((a, b) => b - a);
  const last = await db.attempt.findMany({ where: { userId: user.id, questionId: { in: questions.map((q) => q.id) } }, orderBy: { createdAt: "asc" }, select: { questionId: true, isCorrect: true } });
  const lastResult: Record<string, boolean> = {};
  for (const a of last) lastResult[a.questionId] = a.isCorrect;

  return (
    <div>
      <PageHeader title="PYQ Library"
        subtitle="Every past paper as a computer-based test, with a marksheet at the end."
        actions={totalAll > 0 ? <Link href={`/exams?pyq=1${year ? `&year=${year}` : ""}${subject ? `&subject=${subject}` : ""}${chapter ? `&chapter=${chapter}` : ""}`} className="btn-primary">Start a timed PYQ test</Link> : undefined} />

      <PaperLibrary year={Number(year) || years[0]} years={years} tests={Object.fromEntries(PYQ_PAPERS.map((p) => [p.id, state[paperMockId(p.id)]]))} />

      <ChapterTrend />

      <Insights userId={user.id} />

      {totalAll === 0 ? (
        <Empty title="Question-by-question practice" action={user.role === "ADMIN" ? <Link href="/admin/questions/import" className="btn-primary">Import PYQs</Link> : undefined}>
          Previous-year questions with worked solutions will appear here once they are added. Until then, practise in the <Link className="link" href="/gym">Question Gym</Link> or take the <Link className="link" href="/exams">full mock test</Link>.
        </Empty>
      ) : (
        <>
          <PyqFilters chapters={chapters.map((c) => ({ slug: c.slug, name: c.name, subject: c.subject.slug }))} current={searchParams} />
          {papers.length > 0 && (
            <details className="card card-pad mb-4">
              <summary className="cursor-pointer font-semibold">Year-wise and shift-wise papers ({papers.length})</summary>
              <div className="mt-3 flex flex-wrap gap-2">
                {papers.map((p) => (
                  <Link key={`${p.pyqYear}-${p.pyqSession}-${p.pyqShift}`} href={`/pyq?year=${p.pyqYear}${p.pyqSession ? `&session=${encodeURIComponent(p.pyqSession)}` : ""}${p.pyqShift ? `&shift=${encodeURIComponent(p.pyqShift)}` : ""}`} className="chip bg-[var(--surface-2)] hover:bg-electric-500/10">
                    {p.pyqYear} · {p.pyqSession ?? "—"} · {p.pyqShift ?? "—"} ({p._count})
                  </Link>
                ))}
              </div>
            </details>
          )}
          <PyqList questions={questions.map((q) => ({ ...q, type: q.type as import("@/lib/advanced").QType }))} bookmarked={bookmarks.map((b) => b.itemId)} lastResult={lastResult} />
          <div className="mt-6 flex items-center justify-between text-sm">
            <span className="muted">{total} matching · page {page} of {Math.max(1, Math.ceil(total / PAGE))}</span>
            <div className="flex gap-2">
              {page > 1 && <Link className="btn-ghost" href={{ pathname: "/pyq", query: { ...searchParams, page: page - 1 } }}>Previous</Link>}
              {page * PAGE < total && <Link className="btn-ghost" href={{ pathname: "/pyq", query: { ...searchParams, page: page + 1 } }}>Next</Link>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
