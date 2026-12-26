"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Clock } from "lucide-react";
import { QuestionCard, type CardQuestion } from "@/components/QuestionCard";
import { api } from "@/lib/client";
import { cn, fmtDuration } from "@/lib/utils";

export function SetPlayer({ id, questions, first, marked, msLeft, finished, read }: { id: string; questions: CardQuestion[]; first: Record<string, { ok: boolean; sec: number }>; marked: string[]; msLeft: number | null; finished: boolean; read: { slug: string; name: string; score: number }[] }) {
  const [done, setDone] = useState<Record<string, boolean>>(Object.fromEntries(Object.entries(first).map(([k, v]) => [k, v.ok])));
  const [at, setAt] = useState(Math.max(0, questions.findIndex((q) => !first[q.id])));
  const [left, setLeft] = useState(msLeft), [over, setOver] = useState(finished || (msLeft !== null && msLeft <= 0));
  const end = useRef(msLeft === null ? null : Date.now() + msLeft);
  useEffect(() => {
    if (over || end.current === null) return;
    const t = setInterval(() => { const ms = end.current! - Date.now(); setLeft(ms); if (ms <= 0) setOver(true); }, 500);
    return () => clearInterval(t);
  }, [over]);
  const finish = async () => { await api("/api/practice/sets", { method: "PATCH", body: { id } }).catch(() => {}); setOver(true); window.scrollTo({ top: 0 }); };
  const n = Object.keys(done).length, right = Object.values(done).filter(Boolean).length, q = questions[at];
  if (!q) return <p className="muted text-sm">These questions are no longer available. <Link href="/practice" className="link">Build a new set</Link></p>;
  return (
    <div className="space-y-5">
      {read.length > 0 && !over && <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm"><strong>Read these first.</strong> Your scores here are low, so this set starts with basic questions. {read.map((r, i) => <span key={r.slug}>{i > 0 && ", "}<Link href={`/topic/${r.slug}`} className="link">{r.name}</Link></span>)}</div>}
      <div className="card flex flex-wrap items-center gap-2 p-3">
        {questions.map((x, i) => <button key={x.id} onClick={() => setAt(i)} aria-current={i === at ? "step" : undefined} aria-label={`Question ${i + 1}${x.id in done ? (done[x.id] ? ", right" : ", wrong") : ""}`} className={cn("grid h-9 w-9 place-items-center rounded-lg text-xs font-bold", x.id in done ? (done[x.id] ? "bg-emerald-600 text-white" : "bg-rose-600 text-white") : "bg-[var(--surface-2)]", i === at && "outline outline-2 outline-offset-1 outline-electric-500")}>{i + 1}</button>)}
        <span className="ml-auto flex items-center gap-3 text-sm">{left !== null && !over && <span className={cn("flex items-center gap-1 font-mono font-bold tabular-nums", left < 60_000 && "text-rose-500")}><Clock size={15} /> {fmtDuration(Math.max(0, Math.round(left / 1000)))}</span>}{!over && <button className="btn-ghost !py-1.5" onClick={finish}>Finish set</button>}</span>
      </div>
      {over && <section className="card card-pad" aria-live="polite">
        <h2 className="h2">{msLeft !== null && !finished && (left ?? 0) <= 0 ? "Time is up" : "Set finished"}</h2>
        <p className="mt-1 text-sm">{n ? `${right} of ${n} answered questions were right on the first try. ${questions.length - n} left unanswered.` : "You did not answer any question in this set."}</p>
        <div className="mt-4 flex flex-wrap gap-2"><Link href="/practice" className="btn-primary">Build another set</Link>{right < n && <Link href="/mistakes" className="btn-ghost">See your mistakes</Link>}</div>
      </section>}
      {/* a finished timed set can still be read, but its questions are answered from the question page */}
      {over && !(q.id in done) ? <p className="card card-pad text-sm">This question was not answered. <Link href={`/q/${q.id}`} className="link">Open it on its own page</Link></p>
        : <div key={q.id}><QuestionCard q={q} index={at} context={q.source === "PYQ" ? "PYQ" : "GYM"} setId={msLeft !== null && over ? undefined : id} bookmarked={marked.includes(q.id)} lastResult={q.id in done ? done[q.id] : null} onAnswered={(r) => setDone((d) => (q.id in d ? d : { ...d, [q.id]: r.isCorrect }))} /></div>}
      <div className="flex justify-between"><button className="btn-ghost" disabled={at === 0} onClick={() => setAt(at - 1)}><ChevronLeft size={16} /> Previous</button><button className="btn-ghost" disabled={at === questions.length - 1} onClick={() => setAt(at + 1)}>Next <ChevronRight size={16} /></button></div>
    </div>
  );
}
