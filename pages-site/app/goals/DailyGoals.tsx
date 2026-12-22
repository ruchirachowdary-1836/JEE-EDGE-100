"use client";

import { useState } from "react";
import { Plus, Trash2, Copy } from "lucide-react";
import { cn } from "@/lib/utils";
import { useStudent, saveStudent, today, dayOf, DAY, type GoalRec } from "@site/lib/student";

const TEMPLATES = [
  "Finish one Physics topic's notes + Gym level 1–3",
  "Solve 30 Mathematics questions (timed)",
  "Revise 2 Chemistry chapters from the Revision Scheduler",
  "Daily Challenge (3 questions)",
  "Re-attempt 10 questions from the Mistake Notebook",
  "One Speed Drill round",
  "Formula sheet: one chapter, written from memory",
  "Full mock + analysis (mock day)",
];

export function DailyGoals() {
  const s = useStudent();
  const [text, setText] = useState("");
  if (!s) return null;
  const d = today();
  const goals = s.goals[d] ?? [];
  const setGoals = (g: GoalRec[]) => saveStudent((st) => ({ goals: { ...st.goals, [d]: g } }));
  const add = (t: string) => { if (!t.trim()) return; setGoals([...goals, { id: Math.random().toString(36).slice(2), text: t.trim().slice(0, 120), done: false }]); setText(""); };
  const yesterday = s.goals[dayOf(Date.now() - DAY)] ?? [];
  const week = Array.from({ length: 7 }, (_, k) => { const day = dayOf(Date.now() - (6 - k) * DAY); const g = s.goals[day] ?? []; return { day, total: g.length, done: g.filter((x) => x.done).length }; });
  const wTotal = week.reduce((a, w) => a + w.total, 0), wDone = week.reduce((a, w) => a + w.done, 0);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="card card-pad">
        <div className="mb-3 flex items-baseline justify-between"><div className="h2">Today · {new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}</div><div className="muted text-sm">{goals.filter((g) => g.done).length}/{goals.length} done</div></div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add(text); }}>
          <input className="input" placeholder="Add a specific, checkable goal…" value={text} onChange={(e) => setText(e.target.value)} maxLength={120} />
          <button className="btn-primary" type="submit"><Plus size={16} /> Add</button>
        </form>
        <ul className="mt-4 space-y-2">
          {goals.map((g) => (
            <li key={g.id} className="flex items-center gap-3 rounded-xl border border-[var(--border)] p-3">
              <input type="checkbox" className="h-5 w-5 accent-emerald-500" checked={g.done} onChange={() => setGoals(goals.map((x) => (x.id === g.id ? { ...x, done: !x.done } : x)))} aria-label={g.text} />
              <span className={cn("flex-1 text-sm", g.done && "muted line-through")}>{g.text}</span>
              <button className="muted hover:text-rose-500" onClick={() => setGoals(goals.filter((x) => x.id !== g.id))} aria-label="Delete goal"><Trash2 size={15} /></button>
            </li>
          ))}
          {!goals.length && <li className="muted text-sm">No goals yet. Pick from the templates or write your own — 4 to 6 concrete goals is the sweet spot.</li>}
        </ul>
        {yesterday.some((g) => !g.done) && <button className="link mt-3 inline-flex items-center gap-1 text-sm" onClick={() => setGoals([...goals, ...yesterday.filter((g) => !g.done).map((g) => ({ ...g, id: Math.random().toString(36).slice(2), done: false }))])}><Copy size={13} /> Carry over {yesterday.filter((g) => !g.done).length} unfinished goal(s) from yesterday</button>}
        <div className="mt-5">
          <div className="muted mb-1 text-xs font-bold uppercase">Templates</div>
          <div className="flex flex-wrap gap-1">{TEMPLATES.map((t) => <button key={t} onClick={() => add(t)} className="chip border border-[var(--border)] hover:border-electric-400">+ {t}</button>)}</div>
        </div>
      </div>
      <div className="card card-pad h-fit">
        <div className="h2 mb-1">This week</div>
        <div className="font-display text-3xl font-bold">{wTotal ? Math.round((wDone / wTotal) * 100) : 0}%</div>
        <div className="muted text-xs">{wDone} of {wTotal} goals completed</div>
        <div className="mt-4 flex h-28 items-end gap-2">
          {week.map((w) => (
            <div key={w.day} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex w-full flex-1 items-end rounded-md bg-[var(--surface-2)]"><div className="w-full rounded-md bg-emerald-500" style={{ height: `${w.total ? (w.done / w.total) * 100 : 0}%` }} /></div>
              <span className="muted text-[10px]">{new Date(`${w.day}T12:00:00`).toLocaleDateString(undefined, { weekday: "narrow" })}</span>
            </div>
          ))}
        </div>
        <p className="muted mt-3 text-xs">Aim for 80%+. If you keep missing, your goals are too big — split them.</p>
      </div>
    </div>
  );
}
