"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock, Flag, ChevronLeft, ChevronRight, Send, RotateCcw, Play, Gauge, Lightbulb } from "lucide-react";
import { Rich, Inline } from "@/components/Rich";
import { cn, fmtDuration, SUBJECT_META } from "@/lib/utils";
import { marksFor } from "@/lib/scoring";
import type { SiteQuestion } from "@site/lib/data";
import { saveTest, load, type TestRec } from "@site/lib/progress";

const SCHEME = { correct: 4, incorrectMcq: -1, incorrectNumerical: -1, unattempted: 0 };
const ACTIVE_KEY = "jee-edge-active-test";
const ORDER = ["physics", "chemistry", "mathematics"];
type Resp = { opt: number | null; num: string; marked: boolean; visited: boolean };
type Active = { id: string; title: string; ids: string[]; startedAt: number; durationSec: number; resp: Record<string, Resp>; numericalCap?: number | null; qTime?: Record<string, number>; kind?: string };
export type PaperInfo = { slug: string; title: string; pattern: string[]; ids: string[]; durationSec: number; numericalCap: number | null; maxMarks: number };

const readActive = (key: string): Active | null => { try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; } };
const writeActive = (key: string, a: Active | null) => { try { if (a) localStorage.setItem(key, JSON.stringify(a)); else localStorage.removeItem(key); } catch { /* ignore */ } };

const clock = (s: number) => `${Math.floor(s / 3600) ? `${Math.floor(s / 3600)}:` : ""}${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

function shuffle<T>(arr: T[]) { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const answered = (x?: Resp) => !!x && (x.opt !== null || x.num.trim() !== "");

export function TimedTest({ questions, chapters, paper }: { questions: SiteQuestion[]; chapters: { slug: string; name: string; subject: string; count: number }[]; paper?: PaperInfo }) {
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const key = paper ? `jee-edge-active-mock-${paper.slug}` : ACTIVE_KEY;
  const [active, setActive] = useState<Active | null>(null);
  const [result, setResult] = useState<TestRec | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { const a = readActive(key); if (a && a.ids.every((id) => byId.has(id))) setActive(a); setLoaded(true); }, [byId, key]);

  if (!loaded) return null;
  if (result) return <Result rec={result} byId={byId} onAgain={() => setResult(null)} againLabel={paper ? "Back to paper" : "New test"} />;
  if (active) return <Runner active={active} byId={byId} onChange={(a) => { setActive(a); writeActive(key, a); }} onSubmit={(rec) => { writeActive(key, null); setActive(null); saveTest(rec); setResult(rec); }} />;
  if (paper) return <PaperIntro paper={paper} onStart={(a) => { writeActive(key, a); setActive(a); }} />;
  return <Setup questions={questions} chapters={chapters} onStart={(a) => { writeActive(key, a); setActive(a); }} />;
}

function PaperIntro({ paper, onStart }: { paper: PaperInfo; onStart: (a: Active) => void }) {
  const past = load().tests.filter((t) => t.kind === `mock-${paper.slug}`).reverse();
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="card card-pad space-y-4">
        <div className="h2">Instructions</div>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {paper.pattern.map((p) => <li key={p}>{p}</li>)}
          <li>Marking: +4 correct, −1 incorrect (MCQ and numerical), 0 unattempted. Numerical answers are integers.</li>
          <li>Duration {fmtDuration(paper.durationSec)}. The timer keeps running if you refresh or close the tab; the paper is submitted automatically at time-up.</li>
          <li>Use the subject tabs and palette to move around. Time spent on every question is recorded for the Mock Analyzer.</li>
        </ul>
        <button className="btn-primary" onClick={() => onStart({ id: `m${paper.slug}-${Date.now().toString(36)}`, title: paper.title, ids: paper.ids, startedAt: Date.now(), durationSec: paper.durationSec, resp: {}, numericalCap: paper.numericalCap, qTime: {}, kind: `mock-${paper.slug}` })}>
          <Play size={16} /> Start the paper ({fmtDuration(paper.durationSec)})
        </button>
      </div>
      <div className="card card-pad">
        <div className="h2 mb-2">Your attempts</div>
        {past.length === 0 ? <p className="muted text-sm">Not attempted yet.</p> : (
          <ul className="space-y-2 text-sm">{past.map((t) => (
            <li key={t.id} className="flex justify-between gap-2"><span>{new Date(t.t).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</span><span className="font-semibold">{t.score}/{t.max}</span></li>
          ))}</ul>
        )}
        <Link href="/target" className="link mt-3 inline-block text-sm">Compare with your AIR 100 target</Link>
      </div>
    </div>
  );
}

function Setup({ questions, chapters, onStart }: { questions: SiteQuestion[]; chapters: { slug: string; name: string; subject: string; count: number }[]; onStart: (a: Active) => void }) {
  const [subject, setSubject] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [levels, setLevels] = useState<number[]>([3, 4, 5]);
  const [count, setCount] = useState(15);
  const [mpq, setMpq] = useState(2.4);
  const pool = questions.filter((q) => (!subject || chapters.find((c) => c.slug === q.chapterSlug)?.subject === subject) && (!picked.length || picked.includes(q.chapterSlug)) && levels.includes(q.level) && (q.type === "MCQ" || q.type === "NUMERICAL"));
  const n = Math.min(count, pool.length);
  const past = load().tests.slice(-5).reverse();
  const start = () => {
    const subj = (q: SiteQuestion) => chapters.find((c) => c.slug === q.chapterSlug)?.subject ?? "";
    const ids = shuffle(pool).slice(0, n).sort((a, b) => ORDER.indexOf(subj(a)) - ORDER.indexOf(subj(b))).map((q) => q.id);
    onStart({ id: `t${Date.now().toString(36)}`, title: `${subject ? SUBJECT_META[subject].name : "Mixed"} timed test · ${n} questions`, ids, startedAt: Date.now(), durationSec: Math.round(n * mpq * 60), resp: {}, qTime: {} });
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="card card-pad space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">Subject
            <select className="input mt-1" value={subject} onChange={(e) => { setSubject(e.target.value); setPicked([]); }}>
              <option value="">All three subjects</option>{Object.entries(SUBJECT_META).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">Questions ({n} of {pool.length} available)
            <input type="range" min={3} max={Math.max(3, Math.min(75, pool.length))} value={count} onChange={(e) => setCount(Number(e.target.value))} className="mt-3 w-full accent-electric-500" />
          </label>
          <label className="text-sm font-semibold">Minutes per question: {mpq}
            <input type="range" min={1} max={6} step={0.2} value={mpq} onChange={(e) => setMpq(Number(e.target.value))} className="mt-3 w-full accent-electric-500" />
            <span className="muted block text-xs font-normal">JEE Main averages 2.4 minutes per question.</span>
          </label>
          <div className="text-sm font-semibold">Levels
            <div className="mt-1 flex flex-wrap gap-1">{[1, 2, 3, 4, 5].map((l) => (
              <button key={l} onClick={() => setLevels(levels.includes(l) ? levels.filter((x) => x !== l) : [...levels, l])} className={cn("btn-ghost !px-3 !py-1 text-xs", levels.includes(l) && "!border-electric-500 !text-electric-500")}>L{l}</button>
            ))}</div>
          </div>
        </div>
        <div>
          <div className="mb-1 text-sm font-semibold">Chapters (optional — leave empty for all)</div>
          <div className="flex max-h-48 flex-wrap gap-1 overflow-y-auto">
            {chapters.filter((c) => c.count > 0 && (!subject || c.subject === subject)).map((c) => (
              <button key={c.slug} onClick={() => setPicked(picked.includes(c.slug) ? picked.filter((x) => x !== c.slug) : [...picked, c.slug])} className={cn("chip border border-[var(--border)]", picked.includes(c.slug) && "!border-electric-500 bg-electric-500/10 text-electric-600 dark:text-electric-300")}>{c.name} ({c.count})</button>
            ))}
          </div>
        </div>
        <p className="muted text-xs">Marking as in JEE Main 2027: +4 correct, −1 incorrect (both MCQ and numerical), 0 unattempted. Only JEE Main formats are used (no multiple-correct or matching questions). The timer keeps running if you refresh or close the tab, and the test is submitted automatically at time-up.</p>
        <button className="btn-primary" disabled={n < 3} onClick={start}>Start test ({n} questions, {fmtDuration(Math.round(n * mpq * 60))})</button>
        {n < 3 && <p className="text-sm text-rose-500">Choose a wider selection: at least 3 questions are needed.</p>}
      </div>
      <div className="card card-pad">
        <div className="h2 mb-2">Recent tests</div>
        {past.length === 0 ? <p className="muted text-sm">No tests yet. Results appear here and on the Progress page.</p> : (
          <ul className="space-y-2 text-sm">{past.map((t) => (
            <li key={t.id} className="flex justify-between gap-2"><span className="truncate">{new Date(t.t).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · {t.title}</span><span className="font-semibold">{t.score}/{t.max}</span></li>
          ))}</ul>
        )}
        <Link href="/pyq" className="link mt-3 block text-sm">Take a full year-wise mock</Link>
        <Link href="/progress" className="link mt-1 inline-block text-sm">Open the Progress page</Link>
      </div>
    </div>
  );
}

function score(active: Active, byId: Map<string, SiteQuestion>, usedSec: number): TestRec {
  const rec: TestRec = { id: active.id, t: Date.now(), title: active.title, durationSec: active.durationSec, usedSec, score: 0, max: 0, correct: 0, incorrect: 0, unattempted: 0, perSubject: {}, answers: {}, qTime: active.qTime ?? {}, kind: active.kind };
  const cap = active.numericalCap ?? null;
  const numCount: Record<string, number> = {};
  const numAnswered: Record<string, number> = {};
  for (const id of active.ids) { const q = byId.get(id)!; if (q.type === "NUMERICAL") numCount[q.subject] = (numCount[q.subject] ?? 0) + 1; }
  for (const id of active.ids) {
    const q = byId.get(id)!;
    const r = active.resp[id];
    let num = r?.num?.trim() ? Number(r.num) : null;
    if (cap && q.type === "NUMERICAL" && num !== null) {
      numAnswered[q.subject] = (numAnswered[q.subject] ?? 0) + 1;
      if (numAnswered[q.subject] > cap) num = null; // only the first `cap` answered numericals are evaluated
    }
    const res = marksFor(
      { type: q.type, numericalAnswer: q.answer ?? null, numericalTolerance: q.tolerance ?? 0.01, options: (q.options ?? []).map((o, i) => ({ id: String(i), isCorrect: !!o.correct })) },
      { selectedOptionId: r?.opt !== null && r?.opt !== undefined ? String(r.opt) : null, numericalResponse: num !== null && !Number.isNaN(num) ? num : null },
      SCHEME,
    );
    const s = (rec.perSubject[q.subject] ??= { score: 0, max: 0, correct: 0, incorrect: 0, unattempted: 0 });
    rec.score += res.marks; s.score += res.marks;
    if (!res.attempted) { rec.unattempted++; s.unattempted++; rec.answers[id] = null; }
    else if (res.isCorrect) { rec.correct++; s.correct++; rec.answers[id] = true; }
    else { rec.incorrect++; s.incorrect++; rec.answers[id] = false; }
  }
  for (const [subj, s] of Object.entries(rec.perSubject)) {
    const counted = active.ids.filter((id) => { const q = byId.get(id)!; return q.subject === subj && q.type !== "NUMERICAL"; }).length + (cap ? Math.min(cap, numCount[subj] ?? 0) : (numCount[subj] ?? 0));
    s.max = counted * 4; rec.max += s.max;
    if (cap) s.unattempted = Math.max(0, counted - s.correct - s.incorrect);
  }
  if (cap) rec.unattempted = Object.values(rec.perSubject).reduce((a, s) => a + s.unattempted, 0);
  return rec;
}

function Runner({ active, byId, onChange, onSubmit }: { active: Active; byId: Map<string, SiteQuestion>; onChange: (a: Active) => void; onSubmit: (r: TestRec) => void }) {
  const [i, setI] = useState(0);
  const [now, setNow] = useState(Date.now());
  const submitted = useRef(false);
  const activeRef = useRef(active);
  activeRef.current = active;
  const iRef = useRef(i);
  iRef.current = i;
  const left = Math.max(0, Math.round((active.startedAt + active.durationSec * 1000 - now) / 1000));
  const id = active.ids[i];
  const q = byId.get(id)!;
  const r: Resp = active.resp[id] ?? { opt: null, num: "", marked: false, visited: true };
  const subjects = ORDER.filter((s) => active.ids.some((x) => byId.get(x)?.subject === s));
  const cap = active.numericalCap ?? null;
  const numAnsweredIn = (subj: string) => active.ids.filter((x) => { const qq = byId.get(x)!; return qq.subject === subj && qq.type === "NUMERICAL" && answered(active.resp[x]); }).length;
  const capReached = !!cap && q.type === "NUMERICAL" && !answered(r) && numAnsweredIn(q.subject) >= cap;

  const finish = useCallback(() => {
    if (submitted.current) return;
    submitted.current = true;
    const a = activeRef.current;
    onSubmit(score(a, byId, Math.min(a.durationSec, Math.round((Date.now() - a.startedAt) / 1000))));
  }, [byId, onSubmit]);

  // 1 s tick: clock + time spent on the open question
  useEffect(() => {
    const t = setInterval(() => {
      setNow(Date.now());
      const a = activeRef.current;
      const cur = a.ids[iRef.current];
      if (!submitted.current && document.visibilityState === "visible") onChange({ ...a, qTime: { ...(a.qTime ?? {}), [cur]: ((a.qTime ?? {})[cur] ?? 0) + 1 } });
    }, 1000);
    return () => clearInterval(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (left === 0) finish(); }, [left, finish]);
  useEffect(() => { if (!active.resp[id]) onChange({ ...active, resp: { ...active.resp, [id]: { opt: null, num: "", marked: false, visited: true } } }); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch: Partial<Resp>) => onChange({ ...active, resp: { ...active.resp, [id]: { ...r, ...patch } } });
  const confirmSubmit = () => { const un = active.ids.filter((x) => !answered(active.resp[x])).length; if (window.confirm(`Submit now?${un ? ` ${un} question(s) are unanswered.` : ""}`)) finish(); };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-3">
        {subjects.length > 1 && (
          <div className="flex flex-wrap gap-1">
            {subjects.map((s) => {
              const first = active.ids.findIndex((x) => byId.get(x)?.subject === s);
              return <button key={s} onClick={() => setI(first)} className={cn("btn-ghost !py-1.5 text-sm", q.subject === s && "!border-electric-500 !text-electric-500")}>{SUBJECT_META[s]?.name}</button>;
            })}
          </div>
        )}
        <div className="card card-pad">
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold">Question {i + 1} of {active.ids.length}</span>
            <span className="chip bg-[var(--surface-2)]">{SUBJECT_META[q.subject]?.name}</span>
            <span className="chip bg-[var(--surface-2)]">{q.type === "MCQ" ? "Section A · Single correct" : `Section B · Numerical${cap ? ` (any ${cap})` : ""}`}</span>
            <span className="muted">on this question: {fmtDuration((active.qTime ?? {})[id] ?? 0)}</span>
            <span className={cn("ml-auto flex items-center gap-1 font-mono text-sm font-bold", left < 300 ? "text-rose-500" : "")} role="timer" aria-live="off"><Clock size={14} /> {clock(left)}</span>
          </div>
          <Rich text={q.statement} className="text-[15px]" />
          {q.type === "MCQ" ? (
            <div className="mt-4 grid gap-2">
              {q.options!.map((o, k) => (
                <button key={k} onClick={() => set({ opt: r.opt === k ? null : k })} className={cn("rounded-xl border px-4 py-3 text-left text-sm transition", r.opt === k ? "border-electric-500 bg-electric-500/10" : "border-[var(--border)] hover:border-electric-400")}>
                  <span className="mr-2 font-bold">{"ABCD"[k]}.</span><Inline text={o.text} />
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-4">
              <input className="input max-w-xs" inputMode="numeric" placeholder={capReached ? "Locked" : "Your answer (integer)"} disabled={capReached} value={r.num} onChange={(e) => set({ num: e.target.value })} />
              {capReached && <p className="mt-2 text-sm text-amber-600">You have already answered {cap} numerical questions in {SUBJECT_META[q.subject]?.name}. Clear one of them to answer this one.</p>}
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-2">
            <button className="btn-ghost" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft size={16} /> Previous</button>
            <button className={cn("btn-ghost", r.marked && "!border-violet-500 !text-violet-500")} onClick={() => set({ marked: !r.marked })}><Flag size={15} /> {r.marked ? "Marked" : "Mark for review"}</button>
            <button className="btn-ghost" onClick={() => set({ opt: null, num: "" })}>Clear</button>
            <button className="btn-primary ml-auto" disabled={i === active.ids.length - 1} onClick={() => setI(i + 1)}>Save &amp; next <ChevronRight size={16} /></button>
          </div>
        </div>
      </div>
      <div className="card card-pad h-fit lg:sticky lg:top-20">
        <div className="mb-2 flex items-center justify-between text-sm font-semibold"><span>Question palette</span><span className="font-mono">{clock(left)}</span></div>
        <div className="max-h-[55vh] space-y-3 overflow-y-auto">
          {subjects.map((s) => (
            <div key={s}>
              {subjects.length > 1 && <div className="mb-1 text-xs font-bold" style={{ color: SUBJECT_META[s]?.color }}>{SUBJECT_META[s]?.name}{cap ? ` · numericals ${numAnsweredIn(s)}/${cap}` : ""}</div>}
              <div className="grid grid-cols-6 gap-1.5">
                {active.ids.map((x, k) => {
                  if (byId.get(x)?.subject !== s) return null;
                  const rx = active.resp[x];
                  return <button key={x} onClick={() => setI(k)} aria-label={`Question ${k + 1}`} className={cn("h-9 rounded-lg text-xs font-bold", k === i && "ring-2 ring-electric-500", rx?.marked ? "bg-violet-500 text-white" : answered(rx) ? "bg-emerald-500 text-white" : rx?.visited ? "bg-rose-500/15 text-rose-600" : "bg-[var(--surface-2)]")}>{k + 1}</button>;
                })}
              </div>
            </div>
          ))}
        </div>
        <div className="muted mt-3 space-y-1 text-xs"><div>Green: answered · Purple: marked · Red: visited, unanswered</div></div>
        <button className="btn-primary mt-4 w-full" onClick={confirmSubmit}><Send size={15} /> Submit</button>
      </div>
    </div>
  );
}

/** Mock Analyzer: rule-based reading of how the time and attempts went. */
function Analyzer({ rec, byId }: { rec: TestRec; byId: Map<string, SiteQuestion> }) {
  const qt = rec.qTime ?? {};
  const ids = Object.keys(rec.answers);
  if (!Object.keys(qt).length) return null;
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
  const tCorrect = avg(ids.filter((x) => rec.answers[x] === true).map((x) => qt[x] ?? 0));
  const tWrong = avg(ids.filter((x) => rec.answers[x] === false).map((x) => qt[x] ?? 0));
  const sinks = [...ids].sort((a, b) => (qt[b] ?? 0) - (qt[a] ?? 0)).slice(0, 5).filter((x) => (qt[x] ?? 0) > 0);
  const attempted = rec.correct + rec.incorrect;
  const acc = attempted ? Math.round((rec.correct / attempted) * 100) : 0;
  const attemptRate = rec.max ? Math.round((attempted / (rec.max / 4)) * 100) : 0;
  const perSubjTime = ORDER.map((s) => ({ s, sec: ids.filter((x) => byId.get(x)?.subject === s).reduce((a, x) => a + (qt[x] ?? 0), 0) })).filter((x) => x.sec > 0);
  const negLoss = rec.incorrect;
  const wastedOnWrong = ids.filter((x) => rec.answers[x] === false).reduce((a, x) => a + (qt[x] ?? 0), 0);
  const tips: string[] = [];
  if (acc < 80 && attempted >= 5) tips.push(`Accuracy is ${acc}%. Toppers sit at 90%+. Before marking an answer, re-check units, signs and the question's last line — ${negLoss} wrong answers cost you ${negLoss * 5} marks (4 lost + 1 negative each).`);
  if (attemptRate < 70) tips.push(`You attempted ${attemptRate}% of the counted questions. Do a fast first pass (≈60 s per question), answer every sure-shot, then return to the marked ones.`);
  if (tWrong > tCorrect * 1.4 && tWrong > 90) tips.push(`Wrong answers took ${fmtDuration(tWrong)} on average vs ${fmtDuration(tCorrect)} for correct ones. If you are past 3 minutes without a clear path, mark and move on.`);
  if (wastedOnWrong > 600) tips.push(`${fmtDuration(wastedOnWrong)} went into questions you got wrong. Log them in the Mistake Notebook and tag the cause.`);
  if (perSubjTime.length === 3) {
    const max = perSubjTime.reduce((a, b) => (b.sec > a.sec ? b : a));
    const share = Math.round((max.sec / perSubjTime.reduce((a, b) => a + b.sec, 0)) * 100);
    if (share > 45) tips.push(`${SUBJECT_META[max.s].name} took ${share}% of your time. Aim for roughly a third per subject; start with your strongest subject to bank marks early.`);
  }
  if (!tips.length) tips.push("Balanced attempt. Keep the same rhythm and push accuracy on the hardest third of the paper.");
  return (
    <div className="card card-pad">
      <div className="h2 mb-3 flex items-center gap-2"><Gauge size={18} className="text-electric-500" /> Mock Analyzer</div>
      <div className="grid gap-3 text-sm sm:grid-cols-4">
        <div className="rounded-xl border border-[var(--border)] p-3"><div className="muted text-xs">Accuracy</div><div className="text-xl font-bold">{acc}%</div></div>
        <div className="rounded-xl border border-[var(--border)] p-3"><div className="muted text-xs">Attempt rate</div><div className="text-xl font-bold">{attemptRate}%</div></div>
        <div className="rounded-xl border border-[var(--border)] p-3"><div className="muted text-xs">Avg time · correct</div><div className="text-xl font-bold">{fmtDuration(tCorrect)}</div></div>
        <div className="rounded-xl border border-[var(--border)] p-3"><div className="muted text-xs">Avg time · wrong</div><div className="text-xl font-bold">{fmtDuration(tWrong)}</div></div>
      </div>
      {perSubjTime.length > 1 && (
        <div className="mt-4">
          <div className="muted mb-1 text-xs font-bold uppercase">Time by subject</div>
          <div className="flex h-3 overflow-hidden rounded-full">
            {perSubjTime.map((x) => <div key={x.s} style={{ width: `${(x.sec / perSubjTime.reduce((a, b) => a + b.sec, 0)) * 100}%`, background: SUBJECT_META[x.s].color }} title={`${SUBJECT_META[x.s].name}: ${fmtDuration(x.sec)}`} />)}
          </div>
          <div className="muted mt-1 flex flex-wrap gap-3 text-xs">{perSubjTime.map((x) => <span key={x.s}>{SUBJECT_META[x.s].name}: {fmtDuration(x.sec)}</span>)}</div>
        </div>
      )}
      {sinks.length > 0 && (
        <div className="mt-4 text-sm">
          <div className="muted mb-1 text-xs font-bold uppercase">Biggest time sinks</div>
          <ul className="space-y-1">{sinks.map((x) => <li key={x}>Q{ids.indexOf(x) + 1} · {byId.get(x)?.topicName} — {fmtDuration(qt[x] ?? 0)} {rec.answers[x] === true ? "✓" : rec.answers[x] === false ? "✗" : "(skipped)"}</li>)}</ul>
        </div>
      )}
      <div className="mt-4 space-y-2">{tips.map((t) => <p key={t} className="flex gap-2 text-sm"><Lightbulb size={16} className="mt-0.5 shrink-0 text-amber-500" />{t}</p>)}</div>
    </div>
  );
}

function Result({ rec, byId, onAgain, againLabel }: { rec: TestRec; byId: Map<string, SiteQuestion>; onAgain: () => void; againLabel: string }) {
  const ids = Object.keys(rec.answers);
  return (
    <div className="space-y-4">
      <div className="card card-pad">
        <div className="muted text-xs font-bold uppercase tracking-wide">{rec.title}</div>
        <div className="font-display text-4xl font-bold">{rec.score} <span className="muted text-xl">/ {rec.max}</span></div>
        <div className="muted mt-1 text-sm">{rec.correct} correct · {rec.incorrect} incorrect · {rec.unattempted} unattempted · time used {fmtDuration(rec.usedSec)} of {fmtDuration(rec.durationSec)} · accuracy {rec.correct + rec.incorrect ? Math.round((rec.correct / (rec.correct + rec.incorrect)) * 100) : 0}% of attempted</div>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {Object.entries(rec.perSubject).map(([s, v]) => (
            <div key={s} className="rounded-xl border border-[var(--border)] p-3 text-sm"><div className="font-semibold" style={{ color: SUBJECT_META[s]?.color }}>{SUBJECT_META[s]?.name}</div>{v.score}/{v.max} · {v.correct}✓ {v.incorrect}✗ {v.unattempted}–</div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2"><button className="btn-primary" onClick={onAgain}><RotateCcw size={15} /> {againLabel}</button><Link href="/mistakes" className="btn-ghost">Mistake Notebook</Link><Link href="/target" className="btn-ghost">Target Tracker</Link></div>
      </div>
      <Analyzer rec={rec} byId={byId} />
      <div className="space-y-3">
        {ids.map((id, k) => {
          const q = byId.get(id)!;
          const a = rec.answers[id];
          const ci = q.options?.findIndex((o) => o.correct) ?? -1;
          return (
            <details key={id} className="card card-pad">
              <summary className="flex cursor-pointer items-center gap-2 text-sm">
                <span className={cn("chip", a === true ? "bg-emerald-500/10 text-emerald-600" : a === false ? "bg-rose-500/10 text-rose-600" : "bg-[var(--surface-2)]")}>{a === true ? "+4" : a === false ? "−1" : "0"}</span>
                <span className="font-semibold">Q{k + 1}</span><span className="muted truncate">{q.topicName}</span>
                {rec.qTime?.[id] ? <span className="muted ml-auto text-xs">{fmtDuration(rec.qTime[id])}</span> : null}
              </summary>
              <div className="mt-3 space-y-3 text-sm">
                <Rich text={q.statement} />
                <div className="font-semibold">Answer: {q.type === "MCQ" ? <>({"ABCD"[ci]}) <Inline text={q.options![ci].text} /></> : q.answer}</div>
                <Rich text={q.solution} />
                <Link href={`/gym/${q.topic}`} className="link text-xs">Practise this topic in the Gym</Link>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
