"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Pause, Square, Coffee } from "lucide-react";
import { cn, SUBJECT_META } from "@/lib/utils";
import { useStudent, saveStudent, dayOf, today, DAY } from "@site/lib/student";

const MODES = [{ min: 25, label: "25 min" }, { min: 50, label: "50 min" }, { min: 90, label: "90 min deep work" }];
const RUN_KEY = "jee-edge-focus-run";
type RunState = { endsAt: number; total: number; subject: string; label: string; pausedLeft?: number; brk?: boolean };

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

export function FocusTimer() {
  const s = useStudent();
  const [mode, setMode] = useState(25);
  const [subject, setSubject] = useState("physics");
  const [label, setLabel] = useState("");
  const [run, setRunState] = useState<RunState | null>(null);
  const [now, setNow] = useState(Date.now());
  const logged = useRef(false);
  const setRun = (r: RunState | null) => { setRunState(r); try { if (r) localStorage.setItem(RUN_KEY, JSON.stringify(r)); else localStorage.removeItem(RUN_KEY); } catch { /* ignore */ } };
  useEffect(() => { try { const r = JSON.parse(localStorage.getItem(RUN_KEY) ?? "null"); if (r) setRunState(r); } catch { /* ignore */ } }, []);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);

  const left = run ? (run.pausedLeft ?? Math.max(0, Math.round((run.endsAt - now) / 1000))) : mode * 60;
  useEffect(() => {
    if (!run || run.pausedLeft !== undefined || left > 0) { logged.current = false; return; }
    if (logged.current) return;
    logged.current = true;
    if (!run.brk) {
      saveStudent((st) => ({ focus: [...st.focus, { t: Date.now(), min: Math.round(run.total / 60), subject: run.subject, label: run.label }] }));
      const brk = run.total >= 50 * 60 ? 10 : 5;
      setRun({ endsAt: Date.now() + brk * 60_000, total: brk * 60, subject: run.subject, label: "Break", brk: true });
    } else setRun(null);
  }, [left, run]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { document.title = run ? `${mmss(left)} · ${run.brk ? "Break" : "Focus"}` : "Focus Timer · JEE EDGE 100"; }, [left, run]);

  if (!s) return null;
  const start = () => setRun({ endsAt: Date.now() + mode * 60_000, total: mode * 60, subject, label: label.trim() || SUBJECT_META[subject].name });
  const stopEarly = () => {
    if (run && !run.brk) {
      const done = Math.round((run.total - left) / 60);
      if (done >= 5) saveStudent((st) => ({ focus: [...st.focus, { t: Date.now(), min: done, subject: run.subject, label: run.label }] }));
    }
    setRun(null);
  };
  const pct = run ? 1 - left / run.total : 0;

  // stats
  const byDay = new Map<string, number>();
  for (const f of s.focus) byDay.set(dayOf(f.t), (byDay.get(dayOf(f.t)) ?? 0) + f.min);
  const todayMin = byDay.get(today()) ?? 0;
  const week = Array.from({ length: 7 }, (_, k) => byDay.get(dayOf(Date.now() - k * DAY)) ?? 0).reduce((a, b) => a + b, 0);
  const subjMin = Object.keys(SUBJECT_META).map((k) => ({ k, m: s.focus.filter((f) => f.subject === k && Date.now() - f.t < 7 * DAY).reduce((a, f) => a + f.min, 0) }));
  // 12-week heatmap, columns = weeks
  const start0 = Date.now() - 83 * DAY;
  const cells = Array.from({ length: 84 }, (_, k) => { const d = dayOf(start0 + k * DAY); return { d, m: byDay.get(d) ?? 0 }; });
  const shade = (m: number) => (m === 0 ? "bg-[var(--surface-2)]" : m < 60 ? "bg-emerald-500/30" : m < 180 ? "bg-emerald-500/55" : m < 360 ? "bg-emerald-500/80" : "bg-emerald-600");

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="card card-pad flex flex-col items-center">
        <div className="relative my-4 grid h-64 w-64 place-items-center">
          <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90"><circle cx="50" cy="50" r="45" fill="none" stroke="var(--surface-2)" strokeWidth="6" /><circle cx="50" cy="50" r="45" fill="none" stroke={run?.brk ? "#10b981" : "#2b8cff"} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${pct * 282.7} 282.7`} /></svg>
          <div className="text-center"><div className="font-mono text-5xl font-bold">{mmss(left)}</div><div className="muted mt-1 text-sm">{run ? (run.brk ? <span className="inline-flex items-center gap-1"><Coffee size={14} /> Break</span> : run.label) : "Ready"}</div></div>
        </div>
        {!run ? (
          <div className="w-full max-w-md space-y-3">
            <div className="flex flex-wrap justify-center gap-1">{MODES.map((m) => <button key={m.min} onClick={() => setMode(m.min)} className={cn("btn-ghost !py-1.5 text-sm", mode === m.min && "!border-electric-500 !text-electric-500")}>{m.label}</button>)}</div>
            <div className="flex gap-2">
              <select className="input" value={subject} onChange={(e) => setSubject(e.target.value)}>{Object.entries(SUBJECT_META).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select>
              <input className="input" placeholder="What are you working on?" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} />
            </div>
            <button className="btn-primary w-full" onClick={start}><Play size={16} /> Start focus session</button>
          </div>
        ) : (
          <div className="flex gap-2">
            {run.pausedLeft === undefined
              ? <button className="btn-ghost" onClick={() => setRun({ ...run, pausedLeft: left })}><Pause size={16} /> Pause</button>
              : <button className="btn-primary" onClick={() => setRun({ ...run, endsAt: Date.now() + run.pausedLeft! * 1000, pausedLeft: undefined })}><Play size={16} /> Resume</button>}
            <button className="btn-ghost" onClick={stopEarly}><Square size={15} /> {run.brk ? "Skip break" : "Stop"}</button>
          </div>
        )}
        <p className="muted mt-4 max-w-md text-center text-xs">Phone in another room. One task per session. Sessions of 5+ minutes are logged; the timer keeps running if you switch pages.</p>
      </div>
      <div className="space-y-4">
        <div className="card card-pad">
          <div className="grid grid-cols-2 gap-3">
            <div><div className="muted text-xs">Today</div><div className="font-display text-2xl font-bold">{(todayMin / 60).toFixed(1)} h</div></div>
            <div><div className="muted text-xs">Last 7 days</div><div className="font-display text-2xl font-bold">{(week / 60).toFixed(1)} h</div></div>
          </div>
          <div className="mt-3 space-y-1.5">{subjMin.map(({ k, m }) => <div key={k} className="flex items-center gap-2 text-xs"><span className="w-24" style={{ color: SUBJECT_META[k].color }}>{SUBJECT_META[k].name}</span><div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full" style={{ width: `${week ? (m / week) * 100 : 0}%`, background: SUBJECT_META[k].color }} /></div><span className="w-10 text-right">{(m / 60).toFixed(1)}h</span></div>)}</div>
        </div>
        <div className="card card-pad">
          <div className="h2 mb-2">Last 12 weeks</div>
          <div className="grid grid-flow-col grid-rows-7 gap-1">{cells.map((c) => <div key={c.d} title={`${c.d}: ${c.m} min`} className={cn("h-3.5 w-3.5 rounded-sm", shade(c.m))} />)}</div>
          <div className="muted mt-2 text-xs">Darker = more focused hours. AIR 100 aspirants typically log 8–10 hours a day in the final months.</div>
        </div>
      </div>
    </div>
  );
}
