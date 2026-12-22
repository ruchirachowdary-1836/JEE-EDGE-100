"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, XCircle, Clock } from "lucide-react";
import { Rich, Inline } from "@/components/Rich";
import { cn, fmtDuration, SUBJECT_META } from "@/lib/utils";
import type { SiteQuestion } from "@site/lib/data";
import { recordAttempt } from "@site/lib/progress";

/**
 * One MCQ or numerical question with instant checking. Every answer is recorded in the shared
 * progress store, so wrong answers flow into the Mistake Notebook and accuracy into the Priority Matrix.
 * With `limit` (seconds) it counts down and submits as unanswered (wrong) at zero.
 */
export function MiniQuestion({ q, onDone, limit, label, compact }: { q: SiteQuestion; onDone?: (ok: boolean, sec: number) => void; limit?: number; label?: string; compact?: boolean }) {
  const [sel, setSel] = useState<number | null>(null);
  const [num, setNum] = useState("");
  const [res, setRes] = useState<boolean | null>(null);
  const [err, setErr] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const start = useRef(Date.now());
  const done = useRef(false);

  const finish = (ok: boolean) => {
    if (done.current) return;
    done.current = true;
    const sec = Math.round((Date.now() - start.current) / 1000);
    setRes(ok);
    recordAttempt(q.id, ok, sec);
    onDone?.(ok, sec);
  };
  useEffect(() => {
    if (res !== null) return;
    const t = setInterval(() => setElapsed(Math.round((Date.now() - start.current) / 1000)), 250);
    return () => clearInterval(t);
  }, [res]);
  useEffect(() => { if (limit && res === null && elapsed >= limit) finish(false); }); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = () => {
    setErr("");
    if (q.type === "NUMERICAL") {
      if (num.trim() === "" || Number.isNaN(Number(num))) return setErr("Enter a number.");
      finish(Math.abs(Number(num) - (q.answer ?? NaN)) <= (q.tolerance ?? 0.01));
    } else {
      if (sel === null) return setErr("Choose an option first.");
      finish(!!q.options![sel].correct);
    }
  };
  const ci = q.options?.findIndex((o) => o.correct) ?? -1;
  const left = limit ? Math.max(0, limit - elapsed) : null;

  return (
    <div className={cn("card", compact ? "p-4" : "card-pad")}>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        {label && <span className="font-bold">{label}</span>}
        <span className="chip" style={{ background: `${SUBJECT_META[q.subject]?.color}22`, color: SUBJECT_META[q.subject]?.color }}>{SUBJECT_META[q.subject]?.name}</span>
        <span className="muted">{q.chapterName} · {q.topicName}</span>
        <span className={cn("ml-auto flex items-center gap-1 font-mono font-bold", left !== null && left <= 10 && res === null && "text-rose-500")}><Clock size={13} />{left !== null && res === null ? `${left}s` : fmtDuration(elapsed)}</span>
      </div>
      {left !== null && res === null && <div className="mb-3 h-1 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full bg-electric-500 transition-all" style={{ width: `${(left / limit!) * 100}%` }} /></div>}
      <Rich text={q.statement} className="text-[15px]" />
      {q.type === "NUMERICAL" ? (
        <input className="input mt-4 max-w-xs" inputMode="decimal" placeholder="Your answer" disabled={res !== null} value={num} onChange={(e) => setNum(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} />
      ) : (
        <div className="mt-4 grid gap-2">
          {q.options!.map((o, k) => (
            <button key={k} disabled={res !== null} onClick={() => setSel(k)} className={cn("rounded-xl border px-4 py-3 text-left text-sm transition",
              res !== null && k === ci ? "border-emerald-500 bg-emerald-500/10" : res !== null && k === sel ? "border-rose-500 bg-rose-500/10" : sel === k ? "border-electric-500 bg-electric-500/10" : "border-[var(--border)] hover:border-electric-400")}>
              <span className="mr-2 font-bold">{"ABCD"[k]}.</span><Inline text={o.text} />
            </button>
          ))}
        </div>
      )}
      {err && <p className="mt-2 text-sm text-rose-500">{err}</p>}
      {res === null ? (
        <button className="btn-primary mt-4" onClick={submit}>Check answer</button>
      ) : (
        <div className="mt-4 space-y-2 text-sm">
          <div className={cn("flex items-center gap-2 font-semibold", res ? "text-emerald-600" : "text-rose-600")}>
            {res ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
            {res ? "Correct" : left === 0 ? "Time up" : "Not quite"} · answer: {q.type === "NUMERICAL" ? q.answer : <>({"ABCD"[ci]}) <Inline text={q.options![ci].text} /></>}
          </div>
          <details open={!res && !compact}><summary className="link cursor-pointer text-xs">Full solution</summary><div className="mt-2"><Rich text={q.solution} /></div>{q.mistakes && <p className="muted mt-2 text-xs"><b>Common mistake:</b> <Inline text={q.mistakes} /></p>}</details>
          <Link href={`/gym/${q.topic}`} className="link text-xs">More on this topic in the Gym</Link>
        </div>
      )}
    </div>
  );
}
