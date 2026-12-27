"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Clock, ChevronLeft, ChevronRight, CloudOff, Loader2, AlertTriangle, Keyboard, Maximize, User } from "lucide-react";
import { Rich, Inline } from "@/components/Rich";
import { MatchTable } from "@/components/MatchTable";
import { Passage } from "@/components/Passage";
import { Proctor } from "@/components/exam/Proctor";
import { Saver } from "@/components/exam/saver";
import { canFullscreen, closeCamera, enterFullscreen, leaveFullscreen } from "@/components/exam/camera";
import { api } from "@/lib/client";
import { cn, sectionName } from "@/lib/utils";

import type { QType, TypeMarks } from "@/lib/scoring";

type State = "NOT_VISITED" | "NOT_ANSWERED" | "ANSWERED" | "MARKED" | "ANSWERED_MARKED";
type Q = { id: string; section: string; type: QType; statement: string; matchLists?: unknown; passage?: { title: string; body: string } | null; options: { id: string; label: string; text: string }[]; selectedOptionId: string | null; selectedOptionIds: string[]; numericalResponse: number | null; state: State };
type Draft = { opt: string | null; many: string[]; num: string };
const TYPE_TEXT: Record<QType, string> = { MCQ: "One correct option", MULTIPLE: "One or more correct options", MATCH: "Match the lists: one correct option", NUMERICAL: "Type a number" };
const asDraft = (q?: Q): Draft => ({ opt: q?.selectedOptionId ?? null, many: q?.selectedOptionIds ?? [], num: q?.numericalResponse?.toString() ?? "" });

const STATE_STYLE: Record<State, string> = {
  NOT_VISITED: "bg-slate-200 text-slate-700 dark:bg-white/10 dark:text-slate-300",
  NOT_ANSWERED: "bg-rose-500 text-white",
  ANSWERED: "bg-emerald-500 text-white",
  MARKED: "bg-purple-600 text-white rounded-full",
  ANSWERED_MARKED: "bg-purple-600 text-white rounded-full ring-2 ring-emerald-400 ring-offset-1 ring-offset-[var(--surface)]",
};
const STATE_LABEL: Record<State, string> = { NOT_VISITED: "Not visited", NOT_ANSWERED: "Not answered", ANSWERED: "Answered", MARKED: "Marked for review", ANSWERED_MARKED: "Answered & marked (evaluated)" };

export function CBT({ attemptId, title, candidate, endsAt, serverNow, marks, types, numericalCap, proctor, questions: initial }: {
  attemptId: string; title: string; candidate: string; endsAt: string; serverNow: string;
  marks: { correct: number; incorrectMcq: number; incorrectNumerical: number }; types?: TypeMarks; numericalCap?: number; questions: Q[];
  proctor: { faceCheck: boolean; snapshotSec: number; warnings: number; reopened: boolean } | null;
}) {
  const router = useRouter();
  const [qs, setQs] = useState<Q[]>(initial);
  const [idx, setIdx] = useState(0);
  const [draft, setDraftState] = useState<Draft>(asDraft(initial[0]));
  const [waiting, setWaiting] = useState(0);
  const [full, setFull] = useState(true);
  const [away, setAway] = useState(0);
  const [awayShown, setAwayShown] = useState(false);
  const [help, setHelp] = useState(false);
  const [leaveTry, setLeaveTry] = useState(false);
  const saver = useRef<Saver | null>(null);
  const draftKey = `jee-draft:${attemptId}`;
  const [confirm, setConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const offset = useRef(new Date(serverNow).getTime() - Date.now());
  const [remaining, setRemaining] = useState(() => new Date(endsAt).getTime() - (Date.now() + offset.current));
  const enteredAt = useRef(Date.now());
  const submittedRef = useRef(false);

  const sections = useMemo(() => [...new Set(qs.map((q) => q.section))], [qs]);
  const cur = qs[idx];
  // an answer that was picked but not saved yet survives a closed browser, on this device
  const setDraft = (d: Draft) => {
    setDraftState(d);
    try { sessionStorage.removeItem(draftKey); localStorage.setItem(draftKey, JSON.stringify({ id: cur.id, d })); } catch { /* storage blocked */ }
  };

  useEffect(() => {
    const s = new Saver(attemptId, (n, refused) => { setWaiting(n); if (refused) setError(`Not saved: ${refused}`); });
    saver.current = s;
    // answers this device had not sent before the page closed
    const late = s.pending();
    if (late.length) {
      setQs((list) => list.map((q) => { const w = late.find((x) => x.questionId === q.id); return w ? { ...q, state: w.state as State, selectedOptionId: w.selectedOptionId, selectedOptionIds: w.selectedOptionIds, numericalResponse: w.numericalResponse } : q; }));
      setWaiting(late.length);
    }
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) ?? "null") as { id: string; d: Draft } | null;
      const at = saved ? initial.findIndex((q) => q.id === saved.id) : -1;
      if (saved && at >= 0) { setIdx(at); setDraftState(saved.d); }
    } catch { /* nothing saved */ }
    const again = () => void s.flush();
    const id = setInterval(again, 4000);
    window.addEventListener("online", again);
    return () => { clearInterval(id); window.removeEventListener("online", again); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptId]);

  // the browser's back button does not leave a running test
  useEffect(() => {
    history.pushState({ exam: true }, "");
    const back = () => { if (!submittedRef.current) { history.pushState({ exam: true }, ""); setLeaveTry(true); } };
    const fs = () => setFull(!!document.fullscreenElement);
    fs();
    window.addEventListener("popstate", back);
    document.addEventListener("fullscreenchange", fs);
    return () => { window.removeEventListener("popstate", back); document.removeEventListener("fullscreenchange", fs); };
  }, []);

  // without a camera check the page only notes when the test was left. It warns, and changes nothing else.
  useEffect(() => {
    if (proctor) return;
    const tell = (kind: string) => api<{ interruptions?: number }>(`/api/exams/${attemptId}/events`, { body: { kind } }).then((r) => { if (r.interruptions !== undefined) setAway(r.interruptions); }, () => {});
    const leftIt = (kind: string) => { if (submittedRef.current) return; setAwayShown(true); void tell(kind); };
    const hidden = () => { if (document.hidden) leftIt("TAB_HIDDEN"); }, blur = () => { if (!document.hidden) leftIt("WINDOW_BLUR"); };
    document.addEventListener("visibilitychange", hidden); window.addEventListener("blur", blur);
    return () => { document.removeEventListener("visibilitychange", hidden); window.removeEventListener("blur", blur); };
  }, [attemptId, proctor]);

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    try {
      if (saver.current && !(await saver.current.drain())) throw new Error("Some answers have not reached the server. Check your internet connection and submit again. They are safe on this device.");
      await api(`/api/exams/${attemptId}/submit`, { method: "POST" });
      try { localStorage.removeItem(draftKey); } catch { /* storage blocked */ }
      closeCamera();
      leaveFullscreen();
      router.replace(`/exams/${attemptId}/result`);
    } catch (e) {
      submittedRef.current = false;
      setSubmitting(false);
      setError((e as Error).message);
    }
  }, [attemptId, router, draftKey]);

  useEffect(() => {
    const id = setInterval(() => {
      const left = new Date(endsAt).getTime() - (Date.now() + offset.current);
      setRemaining(left);
      if (left <= 0) submit();
    }, 500);
    return () => clearInterval(id);
  }, [endsAt, submit]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (!submittedRef.current) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const persist = (q: Q, state: State, opt: string | null, num: number | null, many: string[] = []) => {
    const delta = Math.round((Date.now() - enteredAt.current) / 1000);
    enteredAt.current = Date.now();
    setQs((list) => list.map((x) => (x.id === q.id ? { ...x, state, selectedOptionId: opt, selectedOptionIds: many, numericalResponse: num } : x)));
    setError("");
    void saver.current?.add({ questionId: q.id, selectedOptionId: opt, selectedOptionIds: many, numericalResponse: num, state, timeDeltaSec: Math.max(0, Math.min(14_000, delta)) });
  };

  // the next question's picture is fetched early, so it is there when the student arrives
  useEffect(() => { const m = /\((\/api\/pyq-image\/[a-z0-9-]+\/\d\d)#/.exec(qs[idx + 1]?.statement ?? ""); if (m) new Image().src = m[1]; }, [idx, qs]);

  const goto = (next: number, list = qs) => {
    const n = Math.max(0, Math.min(list.length - 1, next));
    setIdx(n);
    setDraftState(asDraft(list[n]));
    try { localStorage.removeItem(draftKey); } catch { /* storage blocked */ }
  };

  const draftValue = (): { opt: string | null; many: string[]; num: number | null; has: boolean } => {
    if (cur.type === "MULTIPLE") return { opt: null, many: draft.many, num: null, has: draft.many.length > 0 };
    if (cur.type !== "NUMERICAL") return { opt: draft.opt, many: [], num: null, has: !!draft.opt };
    const v = draft.num.trim();
    if (v === "" || Number.isNaN(Number(v))) return { opt: null, many: [], num: null, has: false };
    return { opt: null, many: [], num: Number(v), has: true };
  };

  const leave = (next: number) => {
    // navigating away keeps only the saved answer; an unvisited question becomes "not answered"
    const state = cur.state === "NOT_VISITED" ? "NOT_ANSWERED" : cur.state;
    persist(cur, state, cur.selectedOptionId, cur.numericalResponse, cur.selectedOptionIds);
    goto(next, qs.map((x) => (x.id === cur.id ? { ...x, state } : x)));
  };

  const saveNext = (mark: boolean) => {
    const d = draftValue();
    if (cur.type === "NUMERICAL" && draft.num.trim() !== "" && Number.isNaN(Number(draft.num))) { setError("Numerical answers must be numbers."); return; }
    if (numericalCap && cur.type === "NUMERICAL" && d.has && numericals(cur.section, cur.id) >= numericalCap) { setError(`Only ${numericalCap} numerical answers count in ${sectionName(cur.section)}, and you have given ${numericalCap}. Clear one of them first to answer this question.`); return; }
    const state: State = d.has ? (mark ? "ANSWERED_MARKED" : "ANSWERED") : mark ? "MARKED" : "NOT_ANSWERED";
    persist(cur, state, d.opt, d.num, d.many);
    const updated = qs.map((x) => (x.id === cur.id ? { ...x, state, selectedOptionId: d.opt, selectedOptionIds: d.many, numericalResponse: d.num } : x));
    goto(idx + 1 < qs.length ? idx + 1 : idx, updated);
  };

  /** numerical answers saved in a section, apart from one question */
  const numericals = (section: string, except?: string) => qs.filter((q) => q.section === section && q.type === "NUMERICAL" && q.numericalResponse !== null && q.id !== except).length;

  const clear = () => {
    setDraft({ opt: null, many: [], num: "" });
    persist(cur, "NOT_ANSWERED", null, null);
  };

  const counts = useMemo(() => {
    const c: Record<State, number> = { NOT_VISITED: 0, NOT_ANSWERED: 0, ANSWERED: 0, MARKED: 0, ANSWERED_MARKED: 0 };
    qs.forEach((q, i) => { c[i === idx && q.state === "NOT_VISITED" ? "NOT_ANSWERED" : q.state]++; });
    return c;
  }, [qs, idx]);

  // letters, not numbers, so typing a numerical answer never triggers one
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || confirm || leaveTry || submitting) return;
    if (help) { if (e.key === "Escape" || e.key === "?") setHelp(false); return; }
    const box = e.target as HTMLElement;
    if (box.tagName === "INPUT" && !["radio", "checkbox"].includes((box as HTMLInputElement).type)) { if (e.key === "Enter") { e.preventDefault(); saveNext(false); } return; }
    const k = e.key.toLowerCase(), opt = /^[a-f]$/.test(k) ? cur.options[k.charCodeAt(0) - 97] : undefined;
    if (opt && cur.type !== "NUMERICAL") setDraft({ ...draft, ...(cur.type === "MULTIPLE" ? { many: draft.many.includes(opt.id) ? draft.many.filter((x) => x !== opt.id) : [...draft.many, opt.id] } : { opt: opt.id }) });
    else if (k === "s") saveNext(false);
    else if (k === "m") saveNext(true);
    else if (k === "x") clear();
    else if (k === "arrowright" && box.tagName !== "INPUT") { if (idx < qs.length - 1) leave(idx + 1); }
    else if (k === "arrowleft" && box.tagName !== "INPUT") { if (idx > 0) leave(idx - 1); }
    else if (k === "?") setHelp(true);
    else return;
    e.preventDefault();
  };
  useEffect(() => { const on = (e: KeyboardEvent) => keys.current(e); window.addEventListener("keydown", on); return () => window.removeEventListener("keydown", on); }, []);

  const mm = Math.max(0, Math.floor(remaining / 60000));
  const ss = Math.max(0, Math.floor((remaining % 60000) / 1000));
  const hh = Math.floor(mm / 60);
  const low = remaining < 5 * 60_000;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
        <div>
          <div className="font-display font-bold">{title}</div>
          <div className="muted flex items-center gap-1 text-xs"><User size={12} /> {candidate} · {types ? `This question: +${types[cur.type].correct}, wrong ${types[cur.type].wrong}` : `+${marks.correct} correct, ${marks.incorrectMcq} wrong MCQ, ${marks.incorrectNumerical} wrong numerical`}</div>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {waiting > 0 && <span className="chip bg-amber-500/15 text-amber-700 dark:text-amber-300" role="status"><CloudOff size={13} /> {waiting} {waiting === 1 ? "answer" : "answers"} waiting to be sent</span>}
          <button className="btn-ghost !py-1.5 text-xs" onClick={() => setHelp(true)}><Keyboard size={14} /> Shortcuts</button>
          {!full && !proctor && canFullscreen() && <button className="btn-ghost !py-1.5 text-xs" onClick={() => void enterFullscreen().catch(() => {})}><Maximize size={14} /> Full screen</button>}
        </div>
        <div className={cn("flex items-center gap-2 rounded-xl px-4 py-2 font-mono text-lg font-bold tabular-nums", low ? "bg-rose-500/15 text-rose-500" : "bg-electric-500/10 text-electric-600 dark:text-electric-300")} aria-live="polite">
          <Clock size={18} /> {hh > 0 ? `${hh}:${String(mm % 60).padStart(2, "0")}` : String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
        </div>
      </header>

      <div className="flex gap-1 overflow-x-auto border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2">
        {sections.map((s) => {
          const first = qs.findIndex((q) => q.section === s);
          return (
            <button key={s} onClick={() => leave(first)} className={cn("whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold", cur.section === s ? "bg-electric-500 text-white" : "muted hover:bg-[var(--surface-2)]")}>
              {sectionName(s)} ({qs.filter((q) => q.section === s).length})
            </button>
          );
        })}
      </div>

      <div className="grid flex-1 gap-4 p-4 lg:grid-cols-[1fr_300px]">
        <main className="card exam-seal flex flex-col">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-3 text-sm">
            <span className="font-bold">Question {idx + 1} of {qs.length}</span>
            <span className="muted">{TYPE_TEXT[cur.type]}{numericalCap && cur.type === "NUMERICAL" ? `. Answer any ${numericalCap} in this section (${numericals(cur.section)} answered)` : ""}</span>
          </div>
          <div className="flex-1 overflow-y-auto p-5">
            <Passage passage={cur.passage} />
            <Rich text={cur.statement} className="text-[15px]" />
            {cur.type === "MATCH" && <MatchTable lists={cur.matchLists} />}
            {cur.type === "MCQ" && cur.options.every((o) => !o.text) ? (
              // the options are printed in the question's picture, so only their letters are needed here
              <fieldset className="mt-5"><legend className="mb-2 text-sm font-semibold">Your answer</legend><div className="grid max-w-md grid-cols-4 gap-2">
                {cur.options.map((o) => { const on = draft.opt === o.id; return (
                  <label key={o.id} className={cn("flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-3 transition", on ? "border-electric-500 bg-electric-500/10" : "border-[var(--border)] hover:border-electric-400")}>
                    <input type="radio" name={`q-${cur.id}`} className="accent-electric-500" checked={on} onChange={() => setDraft({ ...draft, opt: o.id })} aria-label={`Option ${o.label}`} /><span className="font-bold">{o.label}</span>
                  </label>
                ); })}
              </div></fieldset>
            ) : cur.type !== "NUMERICAL" ? (
              <div className="mt-5 grid gap-2">
                {cur.options.map((o) => { const many = cur.type === "MULTIPLE", on = many ? draft.many.includes(o.id) : draft.opt === o.id; return (
                  <label key={o.id} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-sm transition", on ? "border-electric-500 bg-electric-500/10" : "border-[var(--border)] hover:border-electric-400")}>
                    <input type={many ? "checkbox" : "radio"} name={`q-${cur.id}`} className="mt-1 accent-electric-500" checked={on} onChange={() => setDraft({ ...draft, ...(many ? { many: on ? draft.many.filter((x) => x !== o.id) : [...draft.many, o.id] } : { opt: o.id }) })} />
                    <span className="font-bold">{o.label}.</span><span className="flex-1"><Inline text={o.text} /></span>
                  </label>
                ); })}
              </div>
            ) : (
              <div className="mt-5 max-w-xs">
                <input className="input font-mono text-lg" inputMode="decimal" value={draft.num} onChange={(e) => setDraft({ ...draft, num: e.target.value.replace(/[^0-9.\-]/g, "") })} placeholder="Enter value" aria-label="Numerical answer" />
                <div className="mt-2 grid grid-cols-4 gap-1">
                  {["7", "8", "9", "⌫", "4", "5", "6", "-", "1", "2", "3", ".", "0", "C"].map((k) => (
                    <button key={k} className="btn-ghost !px-0 !py-2" onClick={() => setDraft({ ...draft, num: ((v: string) => (k === "⌫" ? v.slice(0, -1) : k === "C" ? "" : k === "-" ? (v.startsWith("-") ? v.slice(1) : `-${v}`) : k === "." && v.includes(".") ? v : v + k))(draft.num) })}>{k}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {error && <div className="mx-5 mb-2 flex items-center gap-2 rounded-lg bg-rose-500/10 px-3 py-2 text-sm text-rose-600"><AlertTriangle size={14} /> {error}</div>}
          <div className="flex flex-wrap gap-2 border-t border-[var(--border)] p-4">
            <button className="btn bg-emerald-600 text-white hover:bg-emerald-700" onClick={() => saveNext(false)}>Save &amp; Next</button>
            <button className="btn bg-purple-600 text-white hover:bg-purple-700" onClick={() => saveNext(true)}>Save &amp; Mark for Review</button>
            <button className="btn-ghost" onClick={clear}>Clear Response</button>
            <div className="ml-auto flex gap-2">
              <button className="btn-ghost" onClick={() => leave(idx - 1)} disabled={idx === 0}><ChevronLeft size={16} /> Back</button>
              <button className="btn-ghost" onClick={() => leave(idx + 1)} disabled={idx === qs.length - 1}>Next <ChevronRight size={16} /></button>
            </div>
          </div>
        </main>

        <aside className="card card-pad h-fit lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-y-auto">
          {!proctor && <p className="muted mb-3 text-xs">{away > 0 ? `You left this page ${away} ${away === 1 ? "time" : "times"}. ` : ""}This page notes when you switch tab or window. It cannot see phones, other devices or screenshots, and it never changes your marks.</p>}
          {proctor && <Proctor attemptId={attemptId} {...proctor} />}
          <div className="mb-3 grid grid-cols-2 gap-2 text-[11px]">
            {(Object.keys(STATE_LABEL) as State[]).map((s) => (
              <div key={s} className="flex items-center gap-2"><span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-md text-[10px] font-bold", STATE_STYLE[s])}>{counts[s]}</span>{STATE_LABEL[s]}</div>
            ))}
          </div>
          {sections.map((s) => (
            <div key={s} className="mb-3">
              <div className="muted mb-1 text-[10px] font-bold uppercase tracking-wide">{sectionName(s)}</div>
              <div className="grid grid-cols-6 gap-1.5">
                {qs.map((q, i) => q.section === s && (
                  <button key={q.id} onClick={() => leave(i)} className={cn("grid h-8 place-items-center rounded-md text-xs font-bold transition", STATE_STYLE[i === idx && q.state === "NOT_VISITED" ? "NOT_ANSWERED" : q.state], i === idx && "outline outline-2 outline-offset-1 outline-electric-500")} aria-label={`Question ${i + 1}: ${STATE_LABEL[q.state]}`}>
                    {i + 1}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <button className="btn-primary mt-2 w-full" onClick={() => setConfirm(true)} disabled={submitting}>Submit test</button>
        </aside>
      </div>

      {awayShown && !proctor && !confirm && !leaveTry && !submitting && (
        <div className="fixed inset-x-0 top-0 z-40 flex justify-center p-3" role="alert"><div className="card flex max-w-xl flex-wrap items-center gap-3 !border-amber-500 p-3 text-sm shadow-xl"><AlertTriangle size={18} className="shrink-0 text-amber-500" /><span className="flex-1">You left the test page. The timer kept running. This is noted on your result, but it does not change your marks.</span><button className="btn-primary !py-1.5" onClick={() => setAwayShown(false)}>Continue</button></div></div>
      )}
      {help && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onClick={() => setHelp(false)}>
          <div role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" className="card card-pad w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h2 className="h2 mb-3">Keyboard shortcuts</h2>
            <dl className="mb-4 grid grid-cols-[90px_1fr] gap-y-2 text-sm">{([["A to F", "Choose an option"], ["S", "Save and go to the next question"], ["M", "Save, mark for review and go on"], ["X", "Clear the answer"], ["← →", "Previous or next question"], ["Enter", "Save a typed number and go on"], ["?", "Open or close this list"]] as const).map(([k, l]) => <div key={k} className="contents"><dt><kbd className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-xs">{k}</kbd></dt><dd>{l}</dd></div>)}</dl>
            <p className="muted mb-4 text-xs">The real exam may not offer these, so practise with the mouse as well.</p>
            <button className="btn-primary w-full" autoFocus onClick={() => setHelp(false)}>Close</button>
          </div>
        </div>
      )}
      {leaveTry && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" role="alertdialog" aria-labelledby="leave-title">
          <div className="card card-pad w-full max-w-md">
            <h2 id="leave-title" className="h2 mb-2">Your test is still running</h2>
            <p className="muted mb-4 text-sm">The timer does not stop if you leave. Saved answers stay saved, and you can come back from Exam Simulator until the time runs out.</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button className="btn-ghost" onClick={() => { submittedRef.current = true; closeCamera(); leaveFullscreen(); location.assign("/exams"); }}>Leave for now</button>
              <button className="btn-ghost" onClick={() => { setLeaveTry(false); setConfirm(true); }}>Submit the test</button>
              <button className="btn-primary" autoFocus onClick={() => setLeaveTry(false)}>Keep going</button>
            </div>
          </div>
        </div>
      )}
      {confirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <div role="dialog" aria-modal="true" aria-label="Submit the test?" className="card card-pad w-full max-w-md">
            <h2 className="h2 mb-2">Submit the test?</h2>
            <p className="muted mb-3 text-sm">You cannot change answers after submitting. Questions only “marked for review” without an answer are not evaluated; “answered &amp; marked” ones are.</p>
            <div className="mb-4 grid grid-cols-2 gap-2 text-sm">
              <div>Answered: <strong>{counts.ANSWERED + counts.ANSWERED_MARKED}</strong></div>
              <div>Not answered: <strong>{counts.NOT_ANSWERED}</strong></div>
              <div>Marked (no answer): <strong>{counts.MARKED}</strong></div>
              <div>Not visited: <strong>{counts.NOT_VISITED}</strong></div>
            </div>
            <div className="flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setConfirm(false)}>Keep working</button>
              <button className="btn-primary" onClick={submit} disabled={submitting}>{submitting && <Loader2 size={16} className="animate-spin" />} Submit</button>
            </div>
          </div>
        </div>
      )}
      {submitting && !confirm && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60"><div className="card card-pad flex items-center gap-2"><Loader2 className="animate-spin" /> Sending your answers…</div></div>
      )}
    </div>
  );
}
