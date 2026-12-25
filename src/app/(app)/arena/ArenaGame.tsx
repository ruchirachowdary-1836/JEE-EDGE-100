"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Swords } from "lucide-react";
import { TeX } from "@/components/Rich";
import { api } from "@/lib/client";
import { cn, SUBJECT_META } from "@/lib/utils";

type Q = { prompt: string; tex: boolean; options: string[] };
type Run = { id: string; seconds: number; questions: Q[] };
type End = { correct: number; wrong: number; score: number; best: number; late: boolean; answers: { slug: string; answer: number }[] };

export function ArenaGame() {
  const router = useRouter();
  const [subject, setSubject] = useState("");
  const [run, setRun] = useState<Run | null>(null);
  const [picks, setPicks] = useState<(number | null)[]>([]);
  const [left, setLeft] = useState(0);
  const [end, setEnd] = useState<End | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const stop = useRef(0), sent = useRef(false), latest = useRef(picks);
  latest.current = picks;

  const start = async () => {
    setBusy(true); setErr(""); setEnd(null);
    try { const r = await api<Run>("/api/arena", { body: subject ? { subject } : {} }); sent.current = false; stop.current = Date.now() + r.seconds * 1000; setPicks([]); setLeft(r.seconds); setRun(r); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const finish = useCallback(async (r: Run, list: (number | null)[]) => {
    if (sent.current) return;
    sent.current = true; setBusy(true); setErr("");
    try { setEnd(await api<End>(`/api/arena/${r.id}`, { body: { answers: r.questions.map((_, i) => list[i] ?? null) } })); router.refresh(); }
    catch (e) { setErr((e as Error).message); sent.current = false; } finally { setBusy(false); }
  }, [router]);
  useEffect(() => {
    if (!run || end) return;
    const t = setInterval(() => { const s = Math.max(0, Math.ceil((stop.current - Date.now()) / 1000)); setLeft(s); if (!s) { clearInterval(t); void finish(run, latest.current); } }, 250);
    return () => clearInterval(t);
  }, [run, end, finish]);
  const pick = (o: number) => { if (!run || busy) return; const list = [...picks, o]; setPicks(list); if (list.length === run.questions.length) void finish(run, list); };
  useEffect(() => {
    if (!run || end) return;
    const key = (e: KeyboardEvent) => { const n = Number(e.key); if (n >= 1 && n <= 4 && latest.current.length < run.questions.length && !e.repeat) pick(n - 1); };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  });

  if (end && run) return (
    <div className="space-y-4">
      <div className="card card-pad fade-up text-center" role="status"><div className="font-display text-5xl font-bold">{end.score}</div><p className="mt-1">{end.late ? "Time ran out before your answers arrived." : `${end.correct} right, ${end.wrong} wrong`}</p><p className="muted text-sm">{end.score >= end.best && end.score > 0 ? "Your best score so far" : `Your best: ${end.best}`}</p><div className="mt-4 flex justify-center gap-2"><button className="btn-primary" onClick={start} disabled={busy}>Play again</button><button className="btn-ghost" onClick={() => { setRun(null); setEnd(null); }}>Change subject</button></div></div>
      <ul className="space-y-2">{run.questions.map((q, i) => { const a = end.answers[i], ok = picks[i] === a.answer; return <li key={i} className={cn("card p-4 text-sm", ok ? "border-emerald-500/50" : "border-rose-500/50")}><div className="overflow-x-auto font-semibold">{q.tex ? q.prompt : <TeX>{q.prompt}</TeX>}</div><div className="mt-1 overflow-x-auto">{q.tex ? <TeX>{q.options[a.answer]}</TeX> : q.options[a.answer]}</div>{!ok && <Link href={`/formulas/${a.slug}`} className="link text-xs">Learn this one</Link>}</li>; })}</ul>
    </div>
  );
  if (!run) return (
    <div className="card bg-hero card-pad flex flex-col items-center gap-5 py-12 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-violet-500/20 text-violet-500"><Swords size={30} /></span>
      <div className="flex flex-wrap justify-center gap-2" role="radiogroup" aria-label="Subject">{[["", "All subjects"], ...Object.entries(SUBJECT_META).map(([k, v]) => [k, v.name])].map(([k, l]) => <button key={k} role="radio" aria-checked={subject === k} className={cn("btn-ghost", subject === k && "!border-electric-500 !text-electric-600 dark:!text-electric-300")} onClick={() => setSubject(k)}>{l}</button>)}</div>
      <button className="btn-primary !px-8 !py-3" onClick={start} disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />} Start round</button>
      <p className="muted text-sm">100 for each right answer, −25 for a wrong one, and a speed bonus once you have 7 right.</p>
      {err && <p className="text-sm text-rose-500" role="alert">{err}</p>}
    </div>
  );
  const i = Math.min(picks.length, run.questions.length - 1), q = run.questions[i];
  return (
    <div className="card card-pad">
      <div className="mb-2 flex justify-between text-sm font-semibold"><span>{i + 1} of {run.questions.length}</span><span className={cn("tabular-nums", left <= 20 && "text-rose-500")}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full rounded-full bg-violet-500 transition-[width] duration-300" style={{ width: `${(left / run.seconds) * 100}%` }} /></div>
      <div key={i} className="fade-up"><p className="muted mt-6 text-sm">{q.tex ? "Which formula is this?" : "What is this formula?"}</p><div className="mb-6 mt-1 min-h-14 overflow-x-auto font-display text-xl font-semibold">{q.tex ? q.prompt : <TeX display>{q.prompt}</TeX>}</div>
        <div className="grid gap-3 sm:grid-cols-2">{q.options.map((o, k) => <button key={k} disabled={busy} onClick={() => pick(k)} className="flex min-h-16 items-center gap-3 overflow-x-auto rounded-xl border border-[var(--border)] p-4 text-left transition hover:border-electric-400 active:scale-[0.98]"><span className="muted text-xs">{k + 1}</span>{q.tex ? <TeX>{o}</TeX> : o}</button>)}</div></div>
      {err && <p className="mt-4 text-sm text-rose-500" role="alert">{err} <button className="link" onClick={() => finish(run, picks)}>Try again</button></p>}
    </div>
  );
}
