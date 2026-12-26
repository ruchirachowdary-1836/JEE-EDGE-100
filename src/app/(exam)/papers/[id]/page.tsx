import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MatchTable } from "@/components/MatchTable";
import { Inline, Rich } from "@/components/Rich";
import { Passage } from "@/components/Passage";
import { SUBJECT_META } from "@/lib/utils";
import { CONTACT_EMAIL } from "@/lib/id-card";
import type { MockPattern } from "@/lib/exam";
import { ensureTimetable, fillPaper, isScheduled } from "@/lib/timetable";
import { when } from "@/lib/timetable-plan";
import { PaperBar, SwapButton } from "./PaperTools";

export const metadata = { title: "Question paper" };
const RUST = "text-[#8c2f1b]", GREY = "text-[#5f6373]";
const TYPE_NAME = { MCQ: "Single correct option", NUMERICAL: "Numerical value", MULTIPLE: "One or more correct options", MATCH: "Matching list" } as const;

/** A test in the JEE EDGE 100 paper format, to read, print or save as PDF. Students can open a DPP from its opening time, and a weekly test once it has closed. */
export default async function PaperPage({ params, searchParams }: { params: { id: string }; searchParams: { answers?: string } }) {
  const user = await requireUser(), admin = user.role === "ADMIN", now = new Date();
  if (isScheduled(params.id)) await ensureTimetable();
  const head = await db.mockExam.findUnique({ where: { id: params.id }, select: { ownerId: true, publishStatus: true, opensAt: true, closesAt: true, ranked: true, _count: { select: { attempts: true } } } });
  if (!head || head.ownerId || (!admin && (!isScheduled(params.id) || head.publishStatus !== "PUBLISHED"))) notFound();
  const closed = !!head.closesAt && head.closesAt <= now;
  if (!admin && !(head.ranked ? closed : head.opensAt && head.opensAt <= now)) redirect("/exams");
  if (isScheduled(params.id)) await fillPaper(params.id);
  const [paper, done, me] = await Promise.all([
    db.mockExam.findUniqueOrThrow({ where: { id: params.id }, include: { items: { orderBy: { order: "asc" }, include: { question: { include: { options: { orderBy: { order: "asc" } }, passage: true, chapter: { select: { name: true } } } } } } } }),
    db.mockAttempt.count({ where: { userId: user.id, mockExamId: params.id, status: "SUBMITTED" } }),
    db.user.findUnique({ where: { id: user.id }, select: { rollNo: true } }),
  ]);
  const mayAnswer = admin || closed || done > 0, answers = mayAnswer && searchParams.answers === "1";
  const pattern = paper.pattern as unknown as MockPattern, m = pattern.marks, list = paper.items.map((it, i) => ({ ...it, n: i + 1 }));
  const max = list.reduce((a, it) => a + (pattern.types?.[it.question.type]?.correct ?? m.correct), 0);
  const subjects = [...new Set(list.map((i) => i.section))], code = `JE100-${paper.id.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(-14)}`;
  const canSwap = admin && isScheduled(paper.id) && head._count.attempts === 0;
  const answerOf = (q: (typeof list)[number]["question"]) => (q.type === "NUMERICAL" ? String(q.numericalAnswer) : q.options.filter((o) => o.isCorrect).map((o) => `(${o.label})`).join(", "));
  return (
    <div className="mx-auto max-w-[860px] px-3 py-6 print:max-w-none print:p-0">
      <PaperBar back={admin ? "/admin/timetable" : "/exams"} answers={answers} mayAnswer={mayAnswer} />
      {admin && isScheduled(paper.id) && <p className="muted no-print mb-3 text-sm">{canSwap ? "Check the questions here. “Change question” brings in another of the same subject and type." : "A student has started this paper, so its questions can no longer change."}</p>}
      <article className="paper shadow-xl" lang="en">
        <div className="paper-seal" aria-hidden>{/* eslint-disable-next-line @next/next/no-img-element */}
          {Array.from({ length: Math.max(1, Math.ceil(list.length / 6)) }, (_, i) => <img key={i} src="/brand/seal.webp" alt="" />)}</div>
        <div className="paper-frame" aria-hidden />
        <table className="sheet">
          <thead><tr><td className="edge"><div className={`hidden justify-between text-[11px] print:flex ${GREY}`}><strong>JEE EDGE 100</strong><span>{paper.title}</span></div></td></tr></thead>
          <tfoot><tr><td className="edge foot"><div className={`hidden justify-between text-[10px] print:flex ${GREY}`}><span>{CONTACT_EMAIL}</span><span>{code}</span></div></td></tr></tfoot>
          <tbody><tr><td className="px-6 sm:px-10 print:px-[15mm]">
            <header className="text-center">
              <h1 className="text-4xl font-bold">JEE EDGE 100</h1>
              <p className={`mt-1 italic ${GREY}`}>Clear every concept. Train for AIR 100.</p>
              <div className="mt-3 border-t-2 border-[#8c2f1b]" /><div className="mt-0.5 border-t border-[#8c2f1b]" />
              <p className={`mt-3 text-xl font-bold ${RUST}`}>{paper.series === "DPP" ? "DAILY PRACTICE PROBLEMS" : paper.series === "WEEKLY" ? "WEEKLY TEST" : "PRACTICE TEST"}</p>
              <p className="font-bold">{paper.title}</p>
            </header>
            <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1 border-y border-[#d0cabc] py-3 text-sm sm:grid-cols-4 print:grid-cols-4">
              {([["Questions", list.length], ["Maximum marks", max], ["Time", `${paper.durationMin} minutes`], ["Opens", paper.opensAt ? when(paper.opensAt) : "Any time"]] as const).map(([k, v]) => <div key={k}><dt className={`text-xs ${GREY}`}>{k}</dt><dd className="font-bold">{v}</dd></div>)}
            </dl>
            <div className="mt-3 grid grid-cols-2 gap-6 text-sm"><div className="border-b border-[#18204a] pb-0.5">Name: <strong>{admin ? "" : user.name}</strong></div><div className="border-b border-[#18204a] pb-0.5">Roll no.: <strong>{admin ? "" : me?.rollNo ?? ""}</strong></div></div>
            <p className={`mt-3 text-sm ${GREY}`}>{pattern.types ? "Marks differ by question type." : `Each right answer earns +${m.correct}. A wrong option costs ${Math.abs(m.incorrectMcq)}, a wrong numerical value ${Math.abs(m.incorrectNumerical)}. A question left blank earns 0.`}</p>
            {subjects.map((s) => { const mine = list.filter((i) => i.section === s); return (
              <section key={s}>
                <h2 className={`mt-6 border-b border-[#8c2f1b] pb-1 text-lg font-bold ${RUST}`}>{SUBJECT_META[s]?.name ?? s}</h2>
                {(["MCQ", "MULTIPLE", "NUMERICAL", "MATCH"] as const).filter((t) => mine.some((i) => i.question.type === t)).map((t) => (
                  <div key={t}><h3 className="mt-3 text-sm font-bold italic">{TYPE_NAME[t]}</h3>
                    <ol>{mine.filter((i) => i.question.type === t).map(({ n, question: q }) => (
                      <li key={q.id} className="question flex gap-3 py-2.5 text-[15px] leading-relaxed">
                        <span className="w-7 shrink-0 text-right font-bold">{n}.</span>
                        <div className="min-w-0 flex-1">
                          <Passage passage={q.passage} /><Rich text={q.statement} />
                          {q.type === "MATCH" && <MatchTable lists={q.matchLists} />}
                          {q.type === "NUMERICAL" ? <p className={`mt-2 text-sm ${GREY}`}>Answer: ____________</p>
                            : <ul className={`mt-1.5 grid gap-x-6 gap-y-1 ${q.options.some((o) => o.text.length > 60) ? "" : "sm:grid-cols-2 print:grid-cols-2"}`}>{q.options.map((o) => <li key={o.id} className="flex gap-2"><span>({o.label})</span><span className="min-w-0"><Inline text={o.text} /></span></li>)}</ul>}
                          {canSwap && <SwapButton id={paper.id} questionId={q.id} chapter={q.chapter.name} />}
                        </div>
                      </li>
                    ))}</ol></div>
                ))}
              </section>
            ); })}
            {list.length === 0 && <p className="py-10 text-center">This paper has no questions yet.</p>}
            {answers && <section className="answers">
              <h2 className={`mt-8 border-b border-[#8c2f1b] pb-1 text-lg font-bold print:mt-0 ${RUST}`}>Answers and solutions</h2>
              <ul className="mt-3 grid grid-cols-3 gap-x-6 text-sm sm:grid-cols-5 print:grid-cols-5">{list.map((i) => <li key={i.questionId} className="border-b border-[#d0cabc] py-1"><strong>{i.n}.</strong> {answerOf(i.question)}</li>)}</ul>
              <ol className="mt-4">{list.map((i) => <li key={i.questionId} className="question flex gap-3 py-2 text-sm leading-relaxed"><span className="w-7 shrink-0 text-right font-bold">{i.n}.</span><div className="min-w-0"><strong>{answerOf(i.question)}</strong><Rich text={i.question.solution} /></div></li>)}</ol>
            </section>}
            <p className={`mt-6 border-t border-[#d0cabc] pt-2 text-center text-xs ${GREY}`}>End of paper. Practice paper by JEE EDGE 100, not an NTA document.{admin && <> <Link href="/admin/timetable" className="no-print underline">Back to the timetable</Link></>}</p>
          </td></tr></tbody>
        </table>
      </article>
    </div>
  );
}
