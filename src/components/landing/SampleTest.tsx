"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Inline, Rich } from "@/components/Rich";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";

type Q = { id: string; subject: string; statement: string; chapter: { name: string }; options: { id: string; label: string; text: string }[] };
type Mark = { right: boolean; correctOptionId: string; solution: string };

/** Three real questions from the bank, marked by the server, without an account. */
export function SampleTest({ questions, next }: { questions: Q[]; next: string }) {
  const [at, setAt] = useState(0), [marks, setMarks] = useState<Record<string, Mark & { picked: string }>>({}), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const q = questions[at], m = q && marks[q.id], score = Object.values(marks).reduce((a, x) => a + (x.right ? 4 : -1), 0);
  const answer = async (optionId: string) => { setBusy(true); setErr(""); try { const r = await api<Mark>("/api/sample", { body: { questionId: q.id, optionId } }); setMarks((x) => ({ ...x, [q.id]: { ...r, picked: optionId } })); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return (
    <div className="glass p-6 sm:p-8">
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">{questions.map((x, i) => <button key={x.id} onClick={() => setAt(i)} aria-current={i === at ? "step" : undefined} className={cn("rounded-lg px-3 py-1.5 font-semibold", i === at ? "bg-electric-600 text-white" : "bg-[var(--surface-2)]")}>{x.subject}</button>)}<span className="ml-auto font-semibold" aria-live="polite">{Object.keys(marks).length ? `Score: ${score} of ${Object.keys(marks).length * 4}` : "+4 right, −1 wrong"}</span></div>
      {q && <div key={q.id}>
        <p className="muted text-xs">{q.chapter.name}</p><Rich text={q.statement} className="mt-1" />
        <div className="mt-4 grid gap-2 sm:grid-cols-2">{q.options.map((o) => <button key={o.id} disabled={busy || !!m} onClick={() => answer(o.id)} className={cn("flex gap-3 rounded-xl border px-4 py-3 text-left text-sm transition", m && o.id === m.correctOptionId ? "border-emerald-500 bg-emerald-500/10" : m && o.id === m.picked ? "border-rose-500 bg-rose-500/10" : "border-[var(--border)] hover:border-electric-400")}><strong>{o.label}.</strong><Inline text={o.text} /></button>)}</div>
        {busy && <Loader2 size={18} className="mt-3 animate-spin" />}
        {m && <div className="fade-up mt-5 border-t border-[var(--border)] pt-4" role="status"><p className="mb-2 font-semibold">{m.right ? "Correct, +4." : "Not correct, −1."} Here is the working:</p><Rich text={m.solution} className="text-sm" /><div className="mt-4">{at + 1 < questions.length ? <button className="btn-primary" onClick={() => setAt(at + 1)}>Next question</button> : <Link href={next} className="btn-primary">Keep practising</Link>}</div></div>}
        {err && <p className="mt-3 text-sm text-rose-500" role="alert">{err}</p>}
      </div>}
    </div>
  );
}
