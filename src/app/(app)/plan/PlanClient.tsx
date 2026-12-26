"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { CheckCircle2, Circle, Loader2, SlidersHorizontal, LifeBuoy, Settings2, BookOpen, Dumbbell, Archive, Repeat, Timer, Coffee } from "lucide-react";
import { api } from "@/lib/client";
import { ProgressBar } from "@/components/ui";
import { PLAN_LENGTHS } from "@/lib/plan";
import { cn, SUBJECT_META } from "@/lib/utils";

type Task = { id: string; day: number; phase: number; kind: string; title: string; detail: string; minutes: number; questionTarget: number | null; completed: boolean; rescheduledFrom: number | null; chapterSlug: string | null };

type Week = { questions: number; accuracy: number | null; minutes: number; cards: number; tests: number; notes: number };
type Report = { now: Week; last: Week; planned: number; finished: number };

const KIND_ICON: Record<string, typeof BookOpen> = { STUDY: BookOpen, PRACTICE: Dumbbell, PYQ: Archive, REVISION: Repeat, MOCK: Timer, BUFFER: Coffee };
const KIND_LINK: Record<string, (t: Task) => string> = {
  STUDY: (t) => (t.chapterSlug ? `/chapter/${t.chapterSlug}` : "/syllabus"),
  PRACTICE: (t) => (t.chapterSlug ? `/chapter/${t.chapterSlug}` : "/gym"),
  PYQ: (t) => (t.chapterSlug ? `/pyq?chapter=${t.chapterSlug}` : "/pyq"),
  REVISION: () => "/revision",
  MOCK: () => "/exams",
  BUFFER: () => "/mistakes",
};
const PHASE_COLOR = ["", "#b83a55", "#0e94c9", "#c07f1c", "#12a070"];

export function PlanSetup({ chapters, initialHours, initialCompleted, hasPlan, daysLeft, goals }: { chapters: { id: string; name: string; subject: string }[]; initialHours: number; initialCompleted: string[]; hasPlan: boolean; daysLeft: number; goals: { targetExam: string; prepLevel: string; main: string; advanced: string; weak: string[]; strong: string[] } }) {
  const router = useRouter();
  const [hours, setHours] = useState(initialHours);
  const [done, setDone] = useState<string[]>(initialCompleted);
  const [g, setG] = useState(goals), [auto, setAuto] = useState(true);
  const rate = (s: string, v: string) => setG({ ...g, weak: v === "WEAK" ? [...g.weak.filter((x) => x !== s), s] : g.weak.filter((x) => x !== s), strong: v === "STRONG" ? [...g.strong.filter((x) => x !== s), s] : g.strong.filter((x) => x !== s) });
  const [length, setLength] = useState<number>(daysLeft >= 75 ? 90 : daysLeft >= 45 ? 60 : 30);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const generate = async () => {
    setErr("");
    if (hasPlan && !confirm("Replace your current plan? Completed-task history in the old plan will be archived.")) return;
    setBusy(true);
    try { await api("/api/plan", { body: { action: "generate", dailyHours: hours, completedChapterIds: done, length, targetExam: g.targetExam, prepLevel: g.prepLevel, weakSubjects: g.weak, strongSubjects: g.strong, targetMainScore: g.main.trim() ? Number(g.main) : null, targetAdvancedScore: g.advanced.trim() ? Number(g.advanced) : null, auto } }); router.refresh(); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="card card-pad">
      <h2 className="h2 mb-1">{hasPlan ? "Rebuild your plan" : "Build your plan"}</h2>
      <p className="muted mb-4 text-sm">It will cover {Math.min(length, Math.max(daysLeft, 0))} days, with one catch-up day a week. Chapters you tick as strong are practised but not studied again.</p>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div><label className="label" htmlFor="p-exam">Target exam</label><select id="p-exam" className="input" value={g.targetExam} onChange={(e) => setG({ ...g, targetExam: e.target.value })}><option value="BOTH">Main and Advanced</option><option value="MAIN">JEE Main</option><option value="ADVANCED">JEE Advanced</option></select></div>
        <div><label className="label" htmlFor="p-level">Where you are now</label><select id="p-level" className="input" value={g.prepLevel} onChange={(e) => setG({ ...g, prepLevel: e.target.value })}><option value="BEGINNER">Beginner</option><option value="INTERMEDIATE">Intermediate</option><option value="ADVANCED">Advanced</option></select></div>
        <div><label className="label" htmlFor="p-main">Target, Main (of 300)</label><input id="p-main" type="number" min={0} max={300} className="input" value={g.main} onChange={(e) => setG({ ...g, main: e.target.value })} /></div>
        <div><label className="label" htmlFor="p-adv">Target, Advanced</label><input id="p-adv" type="number" min={0} max={400} className="input" value={g.advanced} onChange={(e) => setG({ ...g, advanced: e.target.value })} /></div>
      </div>
      <fieldset className="mb-4"><legend className="label">How each subject feels</legend><div className="grid gap-3 sm:grid-cols-3">{Object.entries(SUBJECT_META).map(([k, m]) => <div key={k} className="flex items-center gap-2 text-sm"><span className="flex-1 font-semibold">{m.name}</span><select className="input !w-auto" aria-label={`${m.name}: weak or strong`} value={g.weak.includes(k) ? "WEAK" : g.strong.includes(k) ? "STRONG" : ""} onChange={(e) => rate(k, e.target.value)}><option value="">Average</option><option value="WEAK">Weak</option><option value="STRONG">Strong</option></select></div>)}</div><p className="muted mt-1 text-xs">Weak subjects get more time. Your answers here count too, once there are enough of them.</p></fieldset>
      <div className="mb-4" role="radiogroup" aria-label="Plan length"><div className="label">Length</div><div className="flex gap-2">{PLAN_LENGTHS.map((n) => <button key={n} type="button" role="radio" aria-checked={length === n} onClick={() => setLength(n)} className={cn("btn-ghost", length === n && "!border-electric-500 !text-electric-600 dark:!text-electric-300")}>{n} days</button>)}</div>{length > daysLeft && <p className="muted mt-1 text-xs">Your exam is sooner than that, so the plan stops at the exam.</p>}</div>
      <div className="mb-4 max-w-sm">
        <label className="label">Study hours available per day: {hours} h</label>
        <input type="range" min={2} max={12} step={0.5} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="w-full accent-electric-500" />
        <p className="muted text-xs">{hours > 10 ? "Above 10 hours a day is hard to sustain for two months — consider leaving room for rest." : "Includes everything: study, practice, revision and tests."}</p>
      </div>
      <label className="label">Chapters already completed and strong ({done.length})</label>
      <div className="grid max-h-72 gap-1 overflow-y-auto rounded-xl border border-[var(--border)] p-2 sm:grid-cols-2 lg:grid-cols-3">
        {chapters.map((c) => (
          <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 text-sm hover:bg-[var(--surface-2)]">
            <input type="checkbox" className="accent-electric-500" checked={done.includes(c.id)} onChange={() => setDone((d) => (d.includes(c.id) ? d.filter((x) => x !== c.id) : [...d, c.id]))} />
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: SUBJECT_META[c.subject].color }} />
            <span className="truncate">{c.name}</span>
          </label>
        ))}
      </div>
      <label className="mt-4 flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-electric-500" checked={auto} onChange={(e) => setAuto(e.target.checked)} /><span><strong>Adjust my plan automatically</strong><span className="muted block text-xs">Once a day, missed tasks move to free days and next week&apos;s practice aims at weak chapters. You get a notification each time.</span></span></label>
      {err && <p className="mt-2 text-sm text-rose-500">{err}</p>}
      <button className="btn-primary mt-4" onClick={generate} disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />} {hasPlan ? "Rebuild plan" : "Generate my plan"}</button>
    </div>
  );
}

export function PlanView({ phases, today, startDate, dailyHours, tasks, setup, auto, report }: { phases: { n: number; name: string; focus: string }[]; today: number; startDate: string; dailyHours: number; tasks: Task[]; setup: ReactNode; auto: boolean; report: Report }) {
  const router = useRouter();
  const [state, setState] = useState(tasks);
  // moved or adjusted tasks come back from the server
  useEffect(() => setState(tasks), [tasks]);
  const [day, setDay] = useState(Math.max(1, Math.min(today, Math.max(...tasks.map((t) => t.day)))));
  const [msg, setMsg] = useState("");
  const [showSetup, setShowSetup] = useState(false);
  const lastDay = Math.max(...state.map((t) => t.day));
  const byDay = useMemo(() => {
    const m = new Map<number, Task[]>();
    state.forEach((t) => { if (!m.has(t.day)) m.set(t.day, []); m.get(t.day)!.push(t); });
    return m;
  }, [state]);
  const missed = state.filter((t) => t.day < today && !t.completed && t.kind !== "BUFFER").length;
  const dateOf = (d: number) => new Date(new Date(startDate).getTime() + (d - 1) * 86400_000).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

  const toggle = async (t: Task) => {
    setState((s) => s.map((x) => (x.id === t.id ? { ...x, completed: !x.completed } : x)));
    try { await api("/api/plan", { method: "PATCH", body: { taskId: t.id, completed: !t.completed } }); }
    catch { setState((s) => s.map((x) => (x.id === t.id ? { ...x, completed: t.completed } : x))); }
  };
  const move = async (t: Task, to: number) => {
    setMsg("");
    try { await api("/api/plan", { method: "PATCH", body: { taskId: t.id, day: to } }); setState((s) => s.map((x) => (x.id === t.id ? { ...x, day: to, rescheduledFrom: x.rescheduledFrom ?? x.day } : x))); setMsg(`Moved to ${dateOf(to)}.`); } catch (e) { setMsg((e as Error).message); }
  };
  const [self, setSelf] = useState(auto);
  const flipAuto = async () => { setSelf(!self); try { await api("/api/plan", { body: { action: "auto", on: !self } }); } catch (e) { setSelf(self); setMsg((e as Error).message); } };
  const recover = async () => {
    const r = await api<{ moved: number; unplaced?: number }>("/api/plan", { body: { action: "recover" } });
    setMsg(r.moved ? `Moved ${r.moved} missed task(s) into buffer and lighter days${r.unplaced ? `; ${r.unplaced} could not fit without overloading a day — skip or do them on rest time` : ""}.` : "Nothing to recover.");
    router.refresh();
  };

  const adjust = async () => {
    try { const r = await api<{ changed: number; chapters?: string[] }>("/api/plan", { body: { action: "adjust" } }); setMsg(r.changed ? `Next week's practice now covers ${[...new Set(r.chapters)].slice(0, 3).join(", ")}.` : "No change needed. Your plan already matches your results."); router.refresh(); } catch (e) { setMsg((e as Error).message); }
  };
  const dayTasks = byDay.get(day) ?? [];
  const weekFrom = Math.floor((Math.max(1, today) - 1) / 7) * 7 + 1, weekTasks = state.filter((t) => t.kind !== "BUFFER" && t.day >= weekFrom && t.day < weekFrom + 7), weekDone = weekTasks.filter((t) => t.completed);
  const dayMinutes = dayTasks.reduce((a, t) => a + (t.kind === "BUFFER" ? 0 : t.minutes), 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 md:grid-cols-4">
        {phases.map((p) => {
          const pt = state.filter((t) => t.phase === p.n);
          const pct = pt.length ? Math.round((pt.filter((t) => t.completed).length / pt.length) * 100) : 0;
          const days = [...new Set(pt.map((t) => t.day))];
          return (
            <div key={p.n} className="card card-pad">
              <div className="text-xs font-bold uppercase" style={{ color: PHASE_COLOR[p.n] }}>Phase {p.n} · days {Math.min(...days)}–{Math.max(...days)}</div>
              <div className="font-display font-semibold">{p.name}</div>
              <p className="muted mb-3 text-xs">{p.focus}</p>
              <ProgressBar value={pct} label="Tasks done" />
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {missed > 0 && <button className="btn-violet" onClick={recover}><LifeBuoy size={16} /> Recover {missed} missed task{missed > 1 ? "s" : ""}</button>}
        <button className="btn-ghost" onClick={adjust}><SlidersHorizontal size={16} /> Fit to my results</button>
        <button className="btn-ghost" onClick={() => setShowSetup(!showSetup)}><Settings2 size={16} /> Change the plan</button>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-electric-500" checked={self} onChange={flipAuto} /> Adjust automatically</label>
        <span className="muted text-sm">Budget: {dailyHours} h/day</span>
        {msg && <span className="text-sm text-emerald-600">{msg}</span>}
      </div>
      {showSetup && setup}

      {weekTasks.length > 0 && <div className="card card-pad"><h2 className="h2 mb-3">This week&apos;s goal</h2><ProgressBar value={Math.round((weekDone.length / weekTasks.length) * 100)} label={`${weekDone.length} of ${weekTasks.length} tasks, ${Math.round(weekDone.reduce((a, t) => a + t.minutes, 0) / 60)} of ${Math.round(weekTasks.reduce((a, t) => a + t.minutes, 0) / 60)} hours`} /></div>}

      <section className="card card-pad"><h2 className="h2">Weekly report</h2><p className="muted mb-4 text-sm">The last 7 days against the 7 before. {report.planned ? `${report.finished} of ${report.planned} planned tasks done.` : ""}</p>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">{([["Questions", report.now.questions, report.last.questions], ["Accuracy", report.now.accuracy === null ? "–" : `${report.now.accuracy}%`, report.last.accuracy === null ? "–" : `${report.last.accuracy}%`], ["Focus minutes", report.now.minutes, report.last.minutes], ["Cards reviewed", report.now.cards, report.last.cards], ["Notes finished", report.now.notes, report.last.notes], ["Tests", report.now.tests, report.last.tests]] as const).map(([k, now, last]) => <div key={k}><dt className="muted text-xs">{k}</dt><dd className="font-display text-2xl font-bold">{now}</dd><dd className="muted text-xs">before: {last}</dd></div>)}</dl></section>

      <div className="card card-pad">
        <div className="mb-3 flex items-center justify-between"><h2 className="h2">Calendar</h2><span className="muted text-xs">Day {Math.min(Math.max(today, 0), lastDay)} of {lastDay}</span></div>
        <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-10 lg:grid-cols-15" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(44px, 1fr))" }}>
          {Array.from({ length: lastDay }, (_, i) => i + 1).map((d) => {
            const ts = byDay.get(d) ?? [];
            const done = ts.filter((t) => t.completed).length;
            const all = ts.length;
            const ph = ts[0]?.phase ?? 1;
            const isMissed = d < today && done < ts.filter((t) => t.kind !== "BUFFER").length;
            return (
              <button key={d} onClick={() => setDay(d)} className={cn("relative rounded-lg border p-1.5 text-center text-xs transition", d === day ? "border-electric-500 ring-2 ring-electric-500/30" : "border-[var(--border)]", d === today && "font-bold")}
                style={{ background: all && done === all ? "rgba(16,185,129,0.18)" : undefined }}>
                <div style={{ color: PHASE_COLOR[ph] }}>{d}</div>
                <div className="muted text-[9px]">{dateOf(d)}</div>
                {isMissed && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-rose-500" />}
                {ts.some((t) => t.kind === "MOCK") && <span className="absolute left-1 top-1 h-1.5 w-1.5 rounded-full bg-amber-500" title="Mock test" />}
              </button>
            );
          })}
        </div>
        <p className="muted mt-2 text-xs">Green = all done · red dot = missed tasks · amber dot = mock test day.</p>
      </div>

      <div className="card card-pad">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="h2">Day {day} · {dateOf(day)} {day === today && <span className="chip ml-1 bg-electric-500/10 text-electric-500">today</span>}</h2>
          <span className="muted text-sm">{Math.floor(dayMinutes / 60)} h {dayMinutes % 60} min planned</span>
        </div>
        <ul className="space-y-2">
          {dayTasks.map((t) => {
            const Icon = KIND_ICON[t.kind] ?? BookOpen;
            return (
              <li key={t.id} className={cn("flex items-start gap-3 rounded-xl border border-[var(--border)] p-3", t.completed && "opacity-60")}>
                <button onClick={() => toggle(t)} aria-label={t.completed ? "Mark not done" : "Mark done"} className="mt-0.5">{t.completed ? <CheckCircle2 className="text-emerald-500" size={20} /> : <Circle className="muted" size={20} />}</button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Icon size={15} className="text-electric-500" />
                    <Link href={KIND_LINK[t.kind]?.(t) ?? "#"} className={cn("font-semibold hover:underline", t.completed && "line-through")}>{t.title}</Link>
                    <span className="chip bg-[var(--surface-2)]">{t.minutes} min</span>
                    {t.questionTarget && <span className="chip bg-violet-500/10 text-violet-500">{t.questionTarget} questions</span>}
                    {t.rescheduledFrom && <span className="chip bg-amber-500/10 text-amber-600">moved from day {t.rescheduledFrom}</span>}
                  </div>
                  {t.detail && <p className="muted mt-1 text-sm">{t.detail}</p>}
                  {!t.completed && t.kind !== "BUFFER" && lastDay > today && <label className="muted mt-2 flex items-center gap-2 text-xs">Move to<select className="input !w-auto !py-1 text-xs" value="" onChange={(e) => move(t, Number(e.target.value))}><option value="">another day…</option>{Array.from({ length: Math.min(14, lastDay - Math.max(1, today) + 1) }, (_, i) => Math.max(1, today) + i).filter((d) => d !== t.day).map((d) => <option key={d} value={d}>{dateOf(d)}</option>)}</select></label>}
                </div>
              </li>
            );
          })}
          {dayTasks.length === 0 && <li className="muted text-sm">No tasks on this day.</li>}
        </ul>
      </div>
    </div>
  );
}
