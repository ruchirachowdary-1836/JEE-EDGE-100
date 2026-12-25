"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ArrowRight, Loader2, PlayCircle } from "lucide-react";
import { QuestionCard, type CardQuestion } from "@/components/QuestionCard";
import { api } from "@/lib/client";
import { cn, fmtDate } from "@/lib/utils";

type Result = { right: number; of: number; passed: boolean; nextRevision: string; level: string; score: number };
const NEED = 5;

export function AdaptiveSet({ topic }: { topic: string }) {
  const [q, setQ] = useState<CardQuestion | null>(null);
  const [done, setDone] = useState<{ id: string; ok: boolean }[]>([]);
  const [answered, setAnswered] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const next = useCallback(async (skip: string[]) => {
    setBusy(true); setErr("");
    try {
      const r = await api<{ question: CardQuestion | null }>(`/api/path/next?topic=${topic}&skip=${skip.join(",")}`);
      if (!r.question) setErr("There are no more questions in this topic.");
      setQ(r.question); setAnswered(false);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }, [topic]);
  const finish = async (list: { id: string }[]) => {
    setBusy(true); setErr("");
    try { setResult(await api<Result>("/api/path/finish", { body: { topic, questionIds: list.map((d) => d.id) } })); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  if (result) return (
    <div className="card card-pad fade-up" role="status">
      <h3 className="h2">{result.passed ? "Recovered" : "Not there yet"}: {result.right} of {result.of} right</h3>
      <p className="mt-2 text-sm">You are now at <strong>{result.level}</strong> with a score of {result.score}. {result.passed ? "This topic comes back for revision" : "Read the lesson again. This topic comes back"} on <strong>{fmtDate(result.nextRevision)}</strong>.</p>
      <div className="mt-4 flex flex-wrap gap-2"><button className="btn-primary" onClick={() => { setResult(null); setDone([]); void next([]); }}>Another round</button><Link href="/path" className="btn-ghost">Learning Path</Link></div>
    </div>
  );
  return (
    <div>
      <div className="mb-3 flex items-center gap-2" aria-label={`${done.length} of ${NEED} answered`}>{Array.from({ length: NEED }, (_, i) => <span key={i} className={cn("h-2 flex-1 rounded-full transition-colors", !done[i] ? "bg-slate-200 dark:bg-white/10" : done[i].ok ? "bg-emerald-500" : "bg-rose-500")} />)}</div>
      {!q && <button className="btn-primary" disabled={busy} onClick={() => next([])}>{busy ? <Loader2 size={16} className="animate-spin" /> : <PlayCircle size={16} />} Start the check</button>}
      {q && <QuestionCard key={q.id} q={q} index={done.length - (answered ? 1 : 0)} context="REVISION" path bookmarked={false} onAnswered={(r) => { if (!answered) { setDone((d) => [...d, { id: q.id, ok: r.isCorrect }]); setAnswered(true); } }} />}
      {q && answered && <button className="btn-primary mt-4" disabled={busy} onClick={() => (done.length >= NEED ? finish(done) : next(done.map((d) => d.id)))}>{busy && <Loader2 size={16} className="animate-spin" />}{done.length >= NEED ? "See the result" : "Next question"} <ArrowRight size={15} /></button>}
      {err && <p className="mt-3 text-sm text-rose-500" role="alert">{err}</p>}
    </div>
  );
}
