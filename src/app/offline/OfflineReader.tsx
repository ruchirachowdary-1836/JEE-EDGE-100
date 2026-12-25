"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, WifiOff, XCircle } from "lucide-react";
import { Inline, Rich, TeX } from "@/components/Rich";
import { MatchTable } from "@/components/MatchTable";
import { Panels } from "@/components/Panels";
import { hold, packs, waiting, type OfflinePack } from "@/lib/offline";
import { isNumericalCorrect } from "@/lib/scoring";
import { cn, fmtDate, SUBJECT_META } from "@/lib/utils";

type Q = OfflinePack["questions"][number];
/** The formula sheet of each topic, which is a part of its note. */
const sheets = (p: OfflinePack) => p.notes.flatMap((n) => n.sections.filter((s) => s.title === "Formula sheet").map((s) => ({ topic: n.topic, body: s.body })));

function Question({ q, owner, n, onSaved }: { q: Q; owner: string; n: number; onSaved: () => void }) {
  const [pick, setPick] = useState<string[]>([]), [num, setNum] = useState(""), [right, setRight] = useState<boolean | null>(null), [err, setErr] = useState("");
  const start = useRef(0), many = q.type === "MULTIPLE", number = q.type === "NUMERICAL";
  const begin = () => { if (!start.current) start.current = Date.now(); };
  const check = async () => {
    const value = Number(num);
    if (number ? !num.trim() || !Number.isFinite(value) : !pick.length) return setErr(number ? "Type a number first." : "Choose an answer first.");
    const ok = number ? q.numericalAnswer !== null && isNumericalCorrect(value, q.numericalAnswer, q.tolerance) : q.options.every((o) => o.isCorrect === pick.includes(o.id));
    const id = crypto.randomUUID(), at = Date.now();
    try {
      await hold({ id, owner, at, url: "/api/attempts", method: "POST", body: { questionId: q.id, context: "GYM", timeTakenSec: Math.min(36000, Math.round((at - (start.current || at)) / 1000)), ...(number ? { numericalResponse: value } : many ? { selectedOptionIds: pick } : { selectedOptionId: pick[0] }), offline: { owner, id, at } } });
      setRight(ok); setErr(""); onSaved();
    } catch (e) { setErr((e as Error).message); }
  };
  const done = right !== null;
  return (
    <article className="card card-pad">
      <p className="muted text-xs">Question {n} · {q.topic}{q.level ? ` · level ${q.level}` : ""}{q.saved ? " · saved by you" : ""}</p>
      <Rich className="mt-2" text={q.statement} />{q.matchLists ? <MatchTable lists={q.matchLists as never} /> : null}
      {number ? <input className="input mt-3 max-w-xs" inputMode="decimal" aria-label="Your answer" value={num} disabled={done} onFocus={begin} onChange={(e) => setNum(e.target.value)} /> : (
        <div className="mt-3 space-y-2">{q.options.map((o) => { const on = pick.includes(o.id); return <button key={o.id} type="button" aria-pressed={on} disabled={done} onClick={() => { begin(); setPick(many ? (on ? pick.filter((x) => x !== o.id) : [...pick, o.id]) : [o.id]); }} className={cn("flex w-full gap-3 rounded-xl border p-3 text-left text-sm", done && o.isCorrect ? "border-emerald-500 bg-emerald-500/10" : done && on ? "border-rose-500 bg-rose-500/10" : on ? "border-electric-500 bg-electric-500/10" : "border-[var(--border)]")}><strong>{o.label}</strong><span className="min-w-0"><Inline text={o.text} /></span></button>; })}{many && <p className="muted text-xs">More than one answer can be right.</p>}</div>
      )}
      {err && <p role="alert" className="mt-2 text-sm text-rose-500">{err}</p>}
      {!done ? <button type="button" className="btn-primary mt-3" onClick={check}>Check answer</button> : (
        <div className="mt-3 space-y-3" role="status"><p className={cn("flex items-center gap-2 font-semibold", right ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500")}>{right ? <CheckCircle2 size={18} /> : <XCircle size={18} />}{right ? "Correct" : number ? `The answer is ${q.numericalAnswer}` : "Not quite"}</p><div className="rounded-xl bg-[var(--surface-2)] p-4 text-sm"><Rich text={q.solution} /></div></div>
      )}
    </article>
  );
}

function CardRow({ c, owner, onSaved }: { c: OfflinePack["cards"][number]; owner: string; onSaved: () => void }) {
  const [open, setOpen] = useState(false), [mark, setMark] = useState(c.mark), [err, setErr] = useState("");
  const set = async (m: "MASTERED" | "REVISION") => { try { await hold({ id: `card:${c.type}:${c.id}`, owner, at: Date.now(), url: "/api/revision/review", method: "PATCH", body: { cardType: c.type, itemId: c.id, mark: m } }); setMark(m); onSaved(); } catch (e) { setErr((e as Error).message); } };
  return (
    <article className="card card-pad">
      <p className="muted text-xs">{c.sub}</p><p className="mt-1 font-display font-semibold"><Inline text={c.front} /></p>
      {open ? <><Rich className="mt-3 text-sm" text={c.back} /><div className="mt-3 flex flex-wrap gap-2"><button type="button" aria-pressed={mark === "MASTERED"} className={cn("btn-ghost", mark === "MASTERED" && "!border-emerald-500 !text-emerald-600")} onClick={() => set("MASTERED")}>I know it</button><button type="button" aria-pressed={mark === "REVISION"} className={cn("btn-ghost", mark === "REVISION" && "!border-amber-500 !text-amber-600")} onClick={() => set("REVISION")}>Show me again</button></div></> : <button type="button" className="btn-ghost mt-3" onClick={() => setOpen(true)}>Show answer</button>}
      {err && <p role="alert" className="text-sm text-rose-500">{err}</p>}
    </article>
  );
}

export function OfflineReader() {
  const [all, setAll] = useState<OfflinePack[] | null>(null), [slug, setSlug] = useState(""), [left, setLeft] = useState(0), [err, setErr] = useState(""), [online, setOnline] = useState(true);
  const count = () => { waiting().then((w) => setLeft(w.length), () => {}); };
  useEffect(() => {
    packs().then(setAll, (e) => { setErr((e as Error).message); setAll([]); }); count();
    const on = () => setOnline(navigator.onLine); on();
    window.addEventListener("online", on); window.addEventListener("offline", on);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", on); };
  }, []);
  const p = useMemo(() => all?.find((x) => x.slug === slug), [all, slug]);
  const empty = (t: string) => <p className="muted text-sm">{t}</p>;
  return (
    <main className="mx-auto min-h-screen max-w-3xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div><p className="text-xs font-bold text-electric-500">JEE EDGE 100</p><h1 className="h1">{p ? p.name : "Saved chapters"}</h1></div>
        {p ? <button type="button" className="btn-ghost" onClick={() => setSlug("")}><ArrowLeft size={16} /> All chapters</button> : <a className="btn-ghost" href="/dashboard">{online ? "Back to the site" : "Try again"}</a>}
      </div>
      {!online && <p className="mb-4 flex items-center gap-2 rounded-xl bg-amber-500/10 p-3 text-sm"><WifiOff size={16} /> You are offline. Saved chapters still work.</p>}
      {left > 0 && <p className="muted mb-4 text-sm">{left} {left === 1 ? "answer is" : "answers are"} waiting. They are sent when you open the site with internet.</p>}
      {err && <p role="alert" className="mb-4 text-sm text-rose-500">{err}</p>}
      {all === null ? empty("Loading…") : !p ? (all.length === 0 ? <div className="card card-pad text-center"><p className="font-semibold">No chapters are saved on this device</p><p className="muted mt-1 text-sm">When you have internet, open <a className="link" href="/downloads">Offline study</a> and save the chapters you want.</p></div> : (
        <ul className="space-y-3">{all.map((x) => <li key={x.slug}><button type="button" onClick={() => { setSlug(x.slug); window.scrollTo(0, 0); }} className="card card-lift block w-full p-5 text-left"><span className="muted flex items-center gap-2 text-xs"><span className="h-2 w-2 rounded-full" style={{ background: SUBJECT_META[x.subject]?.color }} />{SUBJECT_META[x.subject]?.name} · saved {fmtDate(new Date(x.savedAt))}</span><span className="mt-1 block font-display font-semibold">{x.name}</span><span className="muted text-xs">{x.notes.length} notes with formula sheets · {x.cards.length} flashcards · {x.questions.length} questions</span></button></li>)}</ul>
      )) : (
        <Panels key={p.slug} label="Chapter parts" panels={[
          { key: "notes", label: "Notes", content: p.notes.length ? <div className="space-y-4">{p.notes.map((n) => <details key={n.topic} className="card card-pad"><summary className="cursor-pointer font-display font-semibold">{n.topic}</summary><div className="mt-4 space-y-5">{n.sections.map((s, i) => <section key={i}><h3 className="mb-1 font-semibold">{s.title}</h3><Rich text={s.body} /></section>)}</div></details>)}</div> : empty("No notes in this chapter.") },
          { key: "formulas", label: "Formulas", content: p.formulas.length + sheets(p).length ? <div className="space-y-3">{sheets(p).map((s) => <article key={s.topic} className="card card-pad"><h3 className="mb-2 font-semibold">{s.topic}</h3><Rich className="text-sm" text={s.body} /></article>)}{p.formulas.map((f) => <article key={f.name} className="card card-pad"><h3 className="font-semibold">{f.name}</h3><TeX display>{f.expression}</TeX><p className="text-sm"><Inline text={f.whenToUse} /></p></article>)}</div> : empty("No formulas were saved for this chapter.") },
          { key: "cards", label: "Flashcards", content: p.cards.length ? <div className="space-y-3">{p.cards.map((c) => <CardRow key={`${c.type}${c.id}`} c={c} owner={p.owner} onSaved={count} />)}</div> : empty("No flashcards in this chapter.") },
          { key: "questions", label: "Questions", content: p.questions.length ? <div className="space-y-4">{p.questions.map((q, i) => <Question key={q.id} q={q} n={i + 1} owner={p.owner} onSaved={count} />)}</div> : empty("No questions were saved for this chapter.") },
        ]} />
      )}
    </main>
  );
}
