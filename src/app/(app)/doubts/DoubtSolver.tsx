"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { AlertTriangle, ChevronRight, ImagePlus, Loader2, RotateCcw, Save, Send, X } from "lucide-react";
import { Rich } from "@/components/Rich";
import { api } from "@/lib/client";
import { shrink } from "@/lib/shrink";
import type { AiState } from "@/lib/ai";
import { cn } from "@/lib/utils";
import { DOUBT_LEVELS, type DoubtLevel } from "@/lib/doubt-levels";

type Q = { id: string; statement: string; options: { label: string; text: string }[]; topic: { name: string; slug: string } | null };
type Turn = { role: "user" | "assistant"; text: string; photo?: boolean; sure?: boolean; doubt?: string };
type Related = { notes: { title: string; href: string }[]; questions: { title: string; href: string; text: string }[] };

/** Steps from the checked solution. Works without AI. */
function Steps({ id }: { id: string }) {
  const [s, setS] = useState<{ total: number; shown: { ask: string; body: string }[]; next: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const show = async (n: number) => { setBusy(true); setErr(""); try { setS(await api(`/api/tutor/${id}?shown=${n}`)); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return (
    <section className="card card-pad">
      <h2 className="h2">Guide me</h2>
      <p className="muted mb-4 text-sm">Answer each question in your notebook first, then check it. These steps come from the checked solution.</p>
      {!s && <button className="btn-primary" disabled={busy} onClick={() => show(0)}>{busy && <Loader2 size={15} className="animate-spin" />} Start</button>}
      <ol className="space-y-4">{s?.shown.map((x, i) => <li key={i} className="fade-up border-l-2 border-emerald-500 pl-4"><p className="mb-1 text-sm font-semibold">{x.ask}</p><Rich text={x.body} className="text-sm" /></li>)}</ol>
      {s?.next && <div className="fade-up mt-4 rounded-xl bg-[var(--surface-2)] p-4" key={s.shown.length}>
        <p className="font-semibold">{s.next}</p>
        <div className="mt-3 flex flex-wrap gap-2"><button className="btn-primary" disabled={busy} onClick={() => show(s.shown.length + 1)}>Check this step <ChevronRight size={15} /></button><button className="btn-ghost" disabled={busy} onClick={() => show(s.total)}>Show the full solution</button></div>
      </div>}
      {s && !s.next && <p className="mt-4 text-sm font-semibold">That is the whole solution. <Link href={`/q/${id}`} className="link">Now answer the question yourself</Link>.</p>}
      {err && <p className="mt-3 text-sm text-rose-500" role="alert">{err}</p>}
    </section>
  );
}

export function DoubtSolver({ ai: first, question }: { ai: AiState; question: Q | null }) {
  const [ai, setAi] = useState(first);
  const [mode, setMode] = useState<"EXPLAIN" | "GUIDE">(question ? "GUIDE" : "EXPLAIN");
  const [level, setLevel] = useState<DoubtLevel>("MAIN");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [image, setImage] = useState<string>();
  const [related, setRelated] = useState<Related | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [bad, setBad] = useState("");
  const file = useRef<HTMLInputElement>(null);

  const send = async (words: string) => {
    if (!words.trim() && !image) return;
    const mine: Turn = { role: "user", text: words.trim() || "Solve the problem in this picture.", photo: !!image };
    const list = [...turns, mine];
    setBusy(true); setBad(""); setMsg("");
    try {
      const r = await api<{ text: string | null; sure?: boolean; doubt?: string; related: Related; ai: AiState; cached?: boolean }>("/api/ai/doubt", { body: { mode, level, turns: list.map(({ role, text }) => ({ role, text })), image, questionId: question?.id } });
      setAi(r.ai); setRelated(r.related);
      if (r.text) { setTurns([...list, { role: "assistant", text: r.text, sure: r.sure, doubt: r.doubt }]); setText(""); }
    } catch (e) { setBad((e as Error).message); } finally { setBusy(false); }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); void send(text); };
  const pick = async (f?: File) => { if (!f) return; setBad(""); try { setImage(await shrink(f)); } catch (e) { setBad((e as Error).message); } };
  const save = async (t: Turn, i: number) => {
    try { await api("/api/study-docs", { body: { title: (turns[i - 1]?.text ?? "Doubt").slice(0, 100).padEnd(2, "."), kind: "REVISION", useAi: false, keep: true, text: t.text } }); setMsg("Saved in Smart Notes."); } catch (e) { setBad((e as Error).message); }
  };
  const off = !ai.on;

  return (
    <div className="space-y-6">
      {question && <section className="card card-pad"><div className="muted mb-2 text-sm">{question.topic?.name}</div><Rich text={question.statement} />{question.options.length > 0 && <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">{question.options.map((o) => <li key={o.label} className="flex gap-2 rounded-xl border border-[var(--border)] p-3"><strong>({o.label})</strong><Rich text={o.text} /></li>)}</ul>}</section>}
      {question && <Steps id={question.id} />}

      {off && <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm">{ai.reason === "key" ? "Written AI answers are not set up on this site yet. " : "Written AI answers are switched off right now. "}You can still search here: it finds the notes and solved questions closest to your doubt.</p>}

      {!off && <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="How to help">
        {([["EXPLAIN", "Explain it"], ["GUIDE", "Guide me with questions"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={mode === k} disabled={turns.length > 0} onClick={() => setMode(k)} className={cn("btn-ghost", mode === k && "!border-electric-500 !text-electric-600 dark:!text-electric-300")}>{l}</button>)}
        <select className="input !w-auto" value={level} onChange={(e) => setLevel(e.target.value as DoubtLevel)} aria-label="Level of explanation">{DOUBT_LEVELS.map((l) => <option key={l.key} value={l.key}>{l.label} level</option>)}</select>
        <span className="muted ml-auto text-xs">{Math.max(0, ai.limit - ai.used)} of {ai.limit} AI requests left today</span>
      </div>}

      {turns.length > 0 && <div className="space-y-4" aria-live="polite">{turns.map((t, i) => (
        <div key={i} className={cn("fade-up", t.role === "user" ? "ml-auto max-w-[85%] rounded-2xl bg-electric-500/15 px-4 py-3 text-sm" : "card card-pad")}>
          {t.photo && <div className="muted mb-1 text-xs">Photo attached</div>}
          {t.role === "assistant" && t.sure === false && <p className="mb-3 flex gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm"><AlertTriangle size={16} className="mt-0.5 shrink-0" /><span><strong>The AI is not sure about this answer.</strong> {t.doubt || "Check each step before you rely on it."}</span></p>}
          <Rich text={t.text} />
          {t.role === "assistant" && <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3"><span className="muted text-xs">Written by AI. It can be wrong, so check it against the notes below.</span><button className="btn-ghost !py-1.5 text-xs" onClick={() => save(t, i)}><Save size={13} /> Save</button></div>}
        </div>
      ))}</div>}

      <form onSubmit={submit} className="card card-pad space-y-3">
        <label className="label" htmlFor="doubt">{turns.length ? (mode === "GUIDE" ? "Your answer or next question" : "Ask a follow-up") : question ? "Ask about this question" : "Your doubt"}</label>
        <textarea id="doubt" className="input min-h-28" maxLength={6000} value={text} onChange={(e) => setText(e.target.value)} placeholder={off ? "For example: moment of inertia of a rod about its end" : "Type the problem or the idea. Use $...$ around equations if you like."} />
        {image && <div className="relative inline-block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/jpeg;base64,${image}`} alt="Your picture" className="max-h-48 rounded-xl border border-[var(--border)]" /><button type="button" className="btn-ghost absolute right-1 top-1 !p-1.5" onClick={() => setImage(undefined)} aria-label="Remove picture"><X size={14} /></button></div>}
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-primary" disabled={busy || (!text.trim() && !image)}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} {off ? "Find help" : turns.length ? "Send" : "Ask"}</button>
          {!off && turns.length === 0 && <><button type="button" className="btn-ghost" onClick={() => file.current?.click()}><ImagePlus size={15} /> Add a photo</button><input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} /></>}
          {mode === "GUIDE" && turns.length > 0 && <button type="button" className="btn-ghost" disabled={busy} onClick={() => send("Please show me the full solution.")}>Show the full solution</button>}
          {turns.length > 0 && <button type="button" className="btn-ghost" onClick={() => { setTurns([]); setImage(undefined); setRelated(null); }}><RotateCcw size={15} /> New doubt</button>}
        </div>
        {!off && <p className="muted text-xs">Your text and photo are sent to {ai.company}, the company that runs the AI. Leave out names, phone numbers and faces.</p>}
        {bad && <p className="text-sm text-rose-500" role="alert">{bad}</p>}{msg && <p className="text-sm" role="status">{msg}</p>}
      </form>

      {related && <section className="grid gap-4 md:grid-cols-2" aria-live="polite">
        <div className="card card-pad"><h2 className="h2 mb-3">From the notes</h2>{related.notes.length ? <ul className="space-y-2 text-sm">{related.notes.map((n) => <li key={n.href}><Link href={n.href} className="link">{n.title}</Link></li>)}</ul> : <p className="muted text-sm">No close match in the notes. Try the name of the topic.</p>}</div>
        <div className="card card-pad"><h2 className="h2 mb-3">Solved questions like this</h2>{related.questions.length ? <ul className="space-y-3 text-sm">{related.questions.map((q) => <li key={q.href}><Link href={q.href} className="link">{q.title}</Link><div className="muted mt-1 line-clamp-3"><Rich text={q.text} /></div></li>)}</ul> : <p className="muted text-sm">No close match in the question bank.</p>}</div>
      </section>}
    </div>
  );
}
