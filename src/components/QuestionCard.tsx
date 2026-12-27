"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, XCircle, Clock, Loader2, Lightbulb, AlertTriangle, Sigma, BookmarkPlus, NotebookPen, Dna, KeyRound, Shuffle, Layers } from "lucide-react";
import { Rich, Inline } from "@/components/Rich";
import { BookmarkButton } from "@/components/BookmarkButton";
import { api } from "@/lib/client";
import { cn, fmtDuration, MISTAKE_LABELS } from "@/lib/utils";
import { TYPE_LABEL, type QType } from "@/lib/advanced";
import { MatchTable } from "@/components/MatchTable";
import { Passage } from "@/components/Passage";
import { ReportQuestion } from "@/components/ReportQuestion";
import { Check } from "@/components/motion";
import { SolutionSteps } from "@/components/StepReveal";

export type CardQuestion = {
  id: string; type: QType; statement: string; matchLists?: unknown; level: number | null; difficulty: string; approxTimeSec: number;
  exam?: string | null; passage?: { title: string; body: string } | null;
  source: string; pyqYear: number | null; pyqSession: string | null; pyqShift: string | null; sourceAttribution: string | null;
  chapter: { name: string; slug: string }; topic: { name: string; slug: string } | null;
  options: { id: string; label: string; text: string }[];
};

type Reveal = {
  isCorrect: boolean; marks: number | null; markScheme: string | null; correctOptionId: string | null; correctAnswerText: string; numericalAnswer: number | null;
  solution: string; conceptTested: string; formulaUsed: string; whyFormula: string; altMethod: string | null; commonMistakes: string; prerequisites?: { slug: string; name: string }[]; approxTimeSec: number;
  options: { id: string; label: string; isCorrect: boolean; explanation: string }[];
  related: { id: string; statement: string; topicSlug: string | null }[];
  levelUnlocked: number | null;
  xpGained: number;
  mistakeCategory?: string | null;
};

export function QuestionCard({ q, index, context, path, setId, bookmarked, lastResult, onAnswered }: {
  q: CardQuestion; index?: number; context: "GYM" | "PYQ" | "REVISION" | "CHALLENGE"; bookmarked: boolean; path?: boolean; setId?: string;
  lastResult?: boolean | null; onAnswered?: (r: { isCorrect: boolean; levelUnlocked: number | null }) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [multi, setMulti] = useState<string[]>([]);
  const optionType = q.type !== "NUMERICAL";
  const [num, setNum] = useState("");
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [category, setCategory] = useState<string>("");
  const [obs, setObs] = useState("");
  const [savedMsg, setSavedMsg] = useState("");
  const [hints, setHints] = useState<{ title: string; body: string }[] | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const start = useRef(Date.now());

  const nextHint = async () => {
    setError("");
    try {
      const list = hints ?? (await api<{ hints: { title: string; body: string }[] }>(`/api/questions/${q.id}/hints`)).hints;
      setHints(list);
      setHintsShown((n) => Math.min(list.length, n + 1));
    } catch (e) { setError((e as Error).message); }
  };

  useEffect(() => {
    if (reveal) return;
    const id = setInterval(() => setElapsed(Math.round((Date.now() - start.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, [reveal]);

  const submit = async () => {
    setError("");
    if ((q.type === "MCQ" || q.type === "MATCH") && !selected) return setError("Choose an option first.");
    if (q.type === "MULTIPLE" && !multi.length) return setError("Tick at least one option.");
    if (q.type === "NUMERICAL" && (num.trim() === "" || Number.isNaN(Number(num)))) return setError("Enter a number (decimals allowed).");
    setBusy(true);
    try {
      const r = await api<Reveal>("/api/attempts", {
        body: { questionId: q.id, context, path, setId, selectedOptionId: q.type === "MCQ" || q.type === "MATCH" ? selected : null, selectedOptionIds: q.type === "MULTIPLE" ? multi : undefined, numericalResponse: q.type === "NUMERICAL" ? Number(num) : null, timeTakenSec: Math.round((Date.now() - start.current) / 1000) },
      });
      setReveal(r);
      setCategory(r.mistakeCategory ?? "");
      onAnswered?.({ isCorrect: r.isCorrect, levelUnlocked: r.levelUnlocked });
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  const retry = () => { setReveal(null); setSelected(null); setMulti([]); setNum(""); setElapsed(0); start.current = Date.now(); setSavedMsg(""); setHintsShown(0); };

  const saveMistake = async (add = false) => {
    try {
      await api("/api/mistakes", { method: "PATCH", body: { questionId: q.id, category: category || null, observation: obs, add } });
      setSavedMsg("Saved to your mistake notebook.");
    } catch (e) { setSavedMsg((e as Error).message); }
  };

  const optState = (id: string) => {
    const chosen = q.type === "MULTIPLE" ? multi.includes(id) : selected === id;
    if (!reveal) return chosen ? "selected" : "idle";
    const o = reveal.options.find((x) => x.id === id);
    if (o?.isCorrect) return "correct";
    if (chosen) return "wrong";
    return "idle";
  };

  return (
    <div className="card card-pad">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
        {index !== undefined && <span className="font-bold">Q{index + 1}</span>}
        {q.level && <span className="chip bg-violet-500/10 text-violet-500">Level {q.level}</span>}
        <span className={cn("chip", q.difficulty === "EASY" ? "bg-emerald-500/10 text-emerald-600" : q.difficulty === "MEDIUM" ? "bg-amber-500/10 text-amber-600" : "bg-rose-500/10 text-rose-600")}>{q.difficulty.toLowerCase()}</span>
        <span className={cn("chip", optionType && q.type !== "MCQ" ? "bg-rose-500/10 text-rose-600 dark:text-rose-300" : "bg-[var(--surface-2)]")}>{TYPE_LABEL[q.type]}</span>
        {q.source === "PYQ" && <span className="chip bg-electric-500/10 text-electric-600">{q.exam === "ADVANCED" ? "JEE Advanced" : "JEE Main"} {q.pyqYear}{q.pyqSession ? ` · ${q.pyqSession}` : ""}{q.pyqShift ? ` · ${q.pyqShift}` : ""}</span>}
        {lastResult !== undefined && lastResult !== null && !reveal && <span className={cn("chip", lastResult ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-600")}>last attempt: {lastResult ? "correct" : "incorrect"}</span>}
        <span className="muted ml-auto flex items-center gap-1"><Clock size={13} /> {fmtDuration(reveal ? 0 : elapsed)} / ~{fmtDuration(q.approxTimeSec)}</span>
      </div>

      <Passage passage={q.passage} />
      <Rich text={q.statement} className="text-[15px]" />
      {q.type === "MATCH" && <MatchTable lists={q.matchLists} />}
      {q.type === "MULTIPLE" && !reveal && <p className="muted mt-2 text-xs">One or more options may be correct. Tick every option you are sure of: a wrong tick costs marks under the JEE Advanced scheme.</p>}

      {optionType ? (
        <div className="mt-4 grid gap-2">
          {q.options.map((o) => {
            const st = optState(o.id);
            const exp = reveal?.options.find((x) => x.id === o.id)?.explanation;
            return (
              <button key={o.id} disabled={!!reveal} aria-pressed={q.type === "MULTIPLE" ? multi.includes(o.id) : selected === o.id} onClick={() => (q.type === "MULTIPLE" ? setMulti((m) => (m.includes(o.id) ? m.filter((x) => x !== o.id) : [...m, o.id])) : setSelected(o.id))}
                className={cn("rounded-xl border px-4 py-3 text-left text-sm transition",
                  st === "idle" && "border-[var(--border)] hover:border-electric-400",
                  st === "selected" && "border-electric-500 bg-electric-500/10",
                  st === "correct" && "glow-ok border-emerald-500 bg-emerald-500/10",
                  st === "wrong" && "shake border-rose-500 bg-rose-500/10")}>
                <div className="flex items-start gap-3">
                  <span className={cn("grid h-6 w-6 shrink-0 place-items-center border text-xs font-bold", q.type === "MULTIPLE" ? "rounded-md" : "rounded-full", st === "correct" ? "border-emerald-500 text-emerald-600" : st === "wrong" ? "border-rose-500 text-rose-600" : "border-[var(--border)]")}>{o.label}</span>
                  <div className="min-w-0 flex-1">
                    <Inline text={o.text} />
                    {reveal && exp && <div className={cn("mt-1 text-xs", st === "correct" ? "text-emerald-700 dark:text-emerald-300" : "muted")}><Inline text={exp} /></div>}
                  </div>
                  {st === "correct" && <Check size={20} className="text-emerald-500" />}
                  {st === "wrong" && <XCircle size={18} className="text-rose-500" />}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-4 flex max-w-xs items-center gap-2">
          <input className={cn("input", reveal && (reveal.isCorrect ? "glow-ok !border-emerald-500" : "shake !border-rose-500"))} inputMode="decimal" placeholder="Your answer" value={num} disabled={!!reveal} onChange={(e) => setNum(e.target.value)} aria-label="Numerical answer"
            onKeyDown={(e) => e.key === "Enter" && submit()} />
        </div>
      )}

      {error && <p className="mt-2 text-sm text-rose-500">{error}</p>}

      {!reveal && hintsShown > 0 && (
        <div className="mt-4 space-y-2" aria-live="polite">
          {hints!.slice(0, hintsShown).map((h) => <div key={h.title} className="fade-up rounded-xl border border-amber-500/40 bg-amber-500/5 px-3 py-2 text-sm"><strong className="mr-1">{h.title}:</strong><Rich text={h.body} className="inline-block align-top" /></div>)}
        </div>
      )}
      {!reveal && hints?.length === 0 && <p className="muted mt-3 text-sm">There are no hints for this question.</p>}

      {!reveal ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button className="btn-primary" onClick={submit} disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />} Submit answer</button>
          {(!hints || hintsShown < hints.length) && <button type="button" className="btn-ghost" onClick={nextHint}><Lightbulb size={15} /> {hintsShown ? "Next hint" : "Hint"}</button>}
          <BookmarkButton itemType="QUESTION" itemId={q.id} initial={bookmarked} small />
        </div>
      ) : (
        <div className="mt-5 space-y-4 border-t border-[var(--border)] pt-4">
          <div role="status" className={cn("relative flex flex-wrap items-center gap-2 rounded-xl px-4 py-3 font-semibold", reveal.isCorrect ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-rose-500/10 text-rose-700 dark:text-rose-300")}>
            {reveal.isCorrect ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
            {reveal.xpGained > 0 && <span className="xp-up pointer-events-none absolute -top-5 right-6 font-display text-xl font-bold text-violet-600 dark:text-violet-300" aria-hidden>+{reveal.xpGained} XP</span>}
            {reveal.isCorrect ? "Correct" : reveal.marks !== null && reveal.marks > 0 ? "Partially correct" : "Incorrect"} · Correct answer: <Inline text={reveal.correctAnswerText} />
            {reveal.marks !== null && <span className="chip bg-[var(--surface)]">{reveal.marks > 0 ? "+" : ""}{reveal.marks} marks</span>}
            {reveal.xpGained > 0 && <span className="chip bg-violet-500/15 text-violet-700 dark:text-violet-300">+{reveal.xpGained} XP</span>}
            <span className="muted ml-auto text-xs font-normal">you took {fmtDuration(elapsed)} · target ~{fmtDuration(reveal.approxTimeSec)}</span>
          </div>

          {reveal.markScheme && <p className="muted text-xs">{reveal.markScheme} The actual scheme is printed on each JEE Advanced paper.</p>}
          <div>
            <div className="mb-1 text-xs font-bold uppercase tracking-wide">Step-by-step solution</div>
            <SolutionSteps text={reveal.solution} className="text-sm" />
          </div>
          <section aria-label="Question DNA" hidden={!reveal.formulaUsed && !reveal.whyFormula && !reveal.prerequisites?.length}>
            <h3 className="mb-2 flex items-center gap-1.5 font-display font-semibold"><Dna size={16} className="text-violet-500" /> Question DNA</h3>
            <dl className="grid gap-px overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--border)] text-sm md:grid-cols-2 [&>*:last-child:nth-child(odd)]:md:col-span-2">
              {([["Concept", Lightbulb, reveal.conceptTested], ["Formulas", Sigma, reveal.formulaUsed], ["Key insight", KeyRound, reveal.whyFormula], ["Common trap", AlertTriangle, reveal.commonMistakes], ["Another method", Shuffle, reveal.altMethod ?? ""]] as const).filter(([, , body]) => body.replace(/[—–\-\s.]/g, "").length > 1).map(([title, Icon, body]) => (
                <div key={title} className="bg-[var(--surface)] p-3"><dt className="mb-1 flex items-center gap-1.5 text-xs font-bold"><Icon size={13} className="text-electric-500" /> {title}</dt><dd><Rich text={body} /></dd></div>
              ))}
              {!!reveal.prerequisites?.length && <div className="bg-[var(--surface)] p-3"><dt className="mb-1 flex items-center gap-1.5 text-xs font-bold"><Layers size={13} className="text-electric-500" /> Builds on</dt><dd className="flex flex-wrap gap-2">{reveal.prerequisites.map((p) => <Link key={p.slug} href={`/chapter/${p.slug}`} className="link">{p.name}</Link>)}</dd></div>}
            </dl>
          </section>

          <div className="rounded-xl border border-[var(--border)] p-3">
            <div className="mb-2 flex items-center gap-1 text-xs font-bold uppercase"><NotebookPen size={13} /> {reveal.isCorrect ? "Was this a lucky guess?" : reveal.mistakeCategory ? "Added to your mistake notebook. We guessed the type: change it if it is wrong" : "Added to your mistake notebook. Choose its type"}</div>
            <div className="grid gap-2 sm:grid-cols-[220px_1fr_auto]">
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Mistake category">
                <option value="">Choose error type…</option>
                {Object.entries(MISTAKE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <input className="input" placeholder="What will you do differently? (optional)" value={obs} onChange={(e) => setObs(e.target.value)} maxLength={4000} />
              <button className="btn-ghost" onClick={() => saveMistake(reveal.isCorrect)}>{reveal.isCorrect ? <><BookmarkPlus size={15} /> Add</> : "Save"}</button>
            </div>
            {savedMsg && <p className="muted mt-1 text-xs">{savedMsg}</p>}
          </div>

          {reveal.related.length > 0 && (
            <div>
              <div className="mb-1 text-xs font-bold uppercase">Related questions</div>
              <ul className="space-y-1 text-sm">
                {reveal.related.map((r) => <li key={r.id}><Link className="link" href={`/q/${r.id}`}>{r.statement.replace(/\$[^$]*\$/g, "…").slice(0, 90)}…</Link></li>)}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={retry}>Try again</button>
            <BookmarkButton itemType="QUESTION" itemId={q.id} initial={bookmarked} small />
            <ReportQuestion id={q.id} />
          </div>
        </div>
      )}
    </div>
  );
}
