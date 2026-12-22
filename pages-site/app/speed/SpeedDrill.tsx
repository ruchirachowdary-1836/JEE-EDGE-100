"use client";

import { useState } from "react";
import { Zap, RotateCcw } from "lucide-react";
import { cn, fmtDuration, SUBJECT_META } from "@/lib/utils";
import type { SiteQuestion } from "@site/lib/data";
import { useStudent, saveStudent } from "@site/lib/student";
import { MiniQuestion } from "../_components/MiniQuestion";

type Run = { ids: string[]; i: number; results: { ok: boolean; sec: number }[]; limit: number; answered: boolean };

function shuffle<T>(a: T[]) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

export function SpeedDrill({ questions }: { questions: SiteQuestion[] }) {
  const s = useStudent();
  const [subject, setSubject] = useState("");
  const [n, setN] = useState(10);
  const [limit, setLimit] = useState(60);
  const [run, setRun] = useState<Run | null>(null);
  const byId = new Map(questions.map((q) => [q.id, q]));
  if (!s) return null;

  if (run && run.results.length === run.ids.length && !run.answered) {
    const correct = run.results.filter((r) => r.ok).length;
    const avg = Math.round(run.results.reduce((a, r) => a + r.sec, 0) / run.results.length);
    return (
      <div className="card card-pad mx-auto max-w-xl text-center">
        <Zap className="mx-auto text-amber-500" size={34} />
        <div className="font-display mt-2 text-4xl font-bold">{correct}/{run.ids.length}</div>
        <div className="muted">average {fmtDuration(avg)} per question · limit {run.limit}s</div>
        <p className="mt-3 text-sm">{correct / run.ids.length >= 0.8 && avg < run.limit * 0.6 ? "Excellent pace and accuracy. Try a tighter time limit next round." : correct / run.ids.length < 0.6 ? "Speed without accuracy costs marks. Slow down slightly and re-read each question's last line." : "Good round. Repeat daily — speed comes from recognising patterns instantly."}</p>
        <button className="btn-primary mt-4" onClick={() => setRun(null)}><RotateCcw size={15} /> New drill</button>
      </div>
    );
  }

  if (run) {
    const q = byId.get(run.ids[run.i])!;
    const last = run.i === run.ids.length - 1;
    return (
      <div className="mx-auto max-w-3xl space-y-3">
        <div className="flex gap-1">{run.ids.map((id, k) => <div key={id} className={cn("h-1.5 flex-1 rounded-full", k < run.results.length ? (run.results[k].ok ? "bg-emerald-500" : "bg-rose-500") : k === run.i ? "bg-electric-500" : "bg-[var(--surface-2)]")} />)}</div>
        <MiniQuestion key={q.id} q={q} limit={run.limit} compact label={`${run.i + 1} / ${run.ids.length}`} onDone={(ok, sec) => setRun((r) => r && { ...r, answered: true, results: [...r.results, { ok, sec }] })} />
        {run.answered && (
          <button className="btn-primary" onClick={() => {
            if (last) {
              const correct = run.results.filter((r) => r.ok).length;
              const avgSec = Math.round(run.results.reduce((a, r) => a + r.sec, 0) / run.results.length);
              saveStudent((st) => ({ speed: [...st.speed, { t: Date.now(), n: run.ids.length, correct, avgSec }].slice(-200) }));
            }
            setRun({ ...run, i: last ? run.i : run.i + 1, answered: false });
          }}>{last ? "See result" : "Next question"}</button>
        )}
      </div>
    );
  }

  const pool = questions.filter((q) => !subject || q.subject === subject);
  const history = [...s.speed].reverse().slice(0, 8);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="card card-pad space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm font-semibold">Subject
            <select className="input mt-1" value={subject} onChange={(e) => setSubject(e.target.value)}>
              <option value="">Mixed</option>{Object.entries(SUBJECT_META).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">Questions
            <select className="input mt-1" value={n} onChange={(e) => setN(Number(e.target.value))}>{[5, 10, 15, 20].map((x) => <option key={x}>{x}</option>)}</select>
          </label>
          <label className="text-sm font-semibold">Seconds per question
            <select className="input mt-1" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>{[30, 45, 60, 90, 120].map((x) => <option key={x}>{x}</option>)}</select>
          </label>
        </div>
        <p className="muted text-sm">Level 1–3 questions with a hard per-question countdown. When the bar runs out the question counts as wrong. AIR 100 aspirants finish easy and medium questions in under a minute so they have time for the hard ones.</p>
        <button className="btn-primary" onClick={() => setRun({ ids: shuffle(pool).slice(0, n).map((q) => q.id), i: 0, results: [], limit, answered: false })}><Zap size={16} /> Start drill</button>
      </div>
      <div className="card card-pad">
        <div className="h2 mb-2">Recent drills</div>
        {history.length === 0 ? <p className="muted text-sm">No drills yet.</p> : (
          <ul className="space-y-1 text-sm">{history.map((h) => <li key={h.t} className="flex justify-between"><span>{new Date(h.t).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span><span>{h.correct}/{h.n} · {fmtDuration(h.avgSec)} avg</span></li>)}</ul>
        )}
      </div>
    </div>
  );
}
