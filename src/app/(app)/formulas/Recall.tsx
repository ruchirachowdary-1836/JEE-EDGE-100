"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Inline, TeX } from "@/components/Rich";
import { api } from "@/lib/client";
import { FORMULA_LEVEL, type FormulaLevel } from "@/lib/formula-mastery";
import { cn, SUBJECT_META } from "@/lib/utils";

type Item = { slug: string; name: string; chapter: string; choices: string[] };
type Mark = { right: boolean; expression: string; whenToUse: string; whenNotToUse: string; level: FormulaLevel };

/** Recall round: see the name, pick the expression. The server marks it. */
export function Recall() {
  const [subject, setSubject] = useState(""), [items, setItems] = useState<Item[] | null>(null), [at, setAt] = useState(0), [mark, setMark] = useState<Mark | null>(null), [picked, setPicked] = useState(""), [right, setRight] = useState(0), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const start = async () => { setBusy(true); setErr(""); try { const r = await api<{ items: Item[] }>(`/api/formulas/recall${subject ? `?subject=${subject}` : ""}`); setItems(r.items); setAt(0); setRight(0); setMark(null); if (!r.items.length) setErr("There are no formulas for this subject yet."); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const answer = async (choice: string) => { if (busy || mark) return; setBusy(true); setErr(""); setPicked(choice); try { const m = await api<Mark>("/api/formulas/recall", { body: { slug: items![at].slug, choice } }); setMark(m); if (m.right) setRight((n) => n + 1); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  const q = items?.[at], over = !!items?.length && at >= items.length;
  return (
    <section className="card card-pad mb-6">
      <h2 className="h2">Recall test</h2>
      {!q && <><p className="muted mb-4 text-sm">{over ? `You recalled ${right} of ${items!.length}. The ones you missed come first next time.` : "You see a name and choose the right expression. The formulas you know least come first."}</p>
        <div className="flex flex-wrap gap-2"><select className="input !w-auto" value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject of the recall test"><option value="">All subjects</option>{Object.entries(SUBJECT_META).map(([k, m]) => <option key={k} value={k}>{m.name}</option>)}</select><button className="btn-primary" disabled={busy} onClick={start}>{busy && <Loader2 size={15} className="animate-spin" />} {over ? "Go again" : "Start"}</button></div></>}
      {q && <div className="mt-3" key={q.slug}>
        <p className="muted text-xs">{at + 1} of {items!.length}, {q.chapter}</p><p className="mb-4 font-display text-lg font-semibold">{q.name}</p>
        <div className="grid gap-2 sm:grid-cols-2">{q.choices.map((c) => <button key={c} disabled={busy || !!mark} onClick={() => answer(c)} className={cn("overflow-x-auto rounded-xl border px-4 py-3 text-center transition", mark && c === mark.expression ? "border-emerald-500 bg-emerald-500/10" : mark && c === picked ? "border-rose-500 bg-rose-500/10" : "border-[var(--border)] hover:border-electric-400")}><TeX>{c}</TeX></button>)}</div>
        {mark && <div className="fade-up mt-4 space-y-2 text-sm" role="status"><p className="font-semibold">{mark.right ? "Right." : "Not this one."} Now: {FORMULA_LEVEL[mark.level].label.toLowerCase()}.</p><p><strong>Use when:</strong> <Inline text={mark.whenToUse} /></p><p><strong>Do not use when:</strong> <Inline text={mark.whenNotToUse} /></p><div className="flex flex-wrap gap-2 pt-1"><button className="btn-primary" autoFocus onClick={() => { setAt(at + 1); setMark(null); }}>Next</button><Link href={`/formulas/${q.slug}`} className="btn-ghost">Study this formula</Link></div></div>}
      </div>}
      {err && <p className="mt-3 text-sm text-rose-500" role="alert">{err}</p>}
    </section>
  );
}
