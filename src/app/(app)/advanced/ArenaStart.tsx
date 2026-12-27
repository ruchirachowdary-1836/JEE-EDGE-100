"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Timer } from "lucide-react";
import { api } from "@/lib/client";
import { cn, SUBJECT_META } from "@/lib/utils";

const FORMATS = [["MULTIPLE", "One or more correct", "Part marks for a correct but incomplete choice"], ["PARAGRAPH", "Paragraph-based", "Several questions on one situation"], ["MATCH", "Matching lists", "Pair the items, then choose the code"], ["INTEGER", "Whole-number answer", "No options to work back from"], ["NUMERICAL", "Numerical", "Decimals allowed"], ["MCQ", "One correct", "Hard single-answer questions"]] as const;

export function ArenaStart({ have }: { have: Record<string, number> }) {
  const router = useRouter();
  const [formats, setFormats] = useState<string[]>(["MULTIPLE", "PARAGRAPH", "MATCH"]), [subject, setSubject] = useState(""), [count, setCount] = useState(9), [mpq, setMpq] = useState(3), [hard, setHard] = useState(true), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const start = async () => {
    setErr("");
    if (!formats.length) return setErr("Choose at least one format.");
    setBusy(true);
    try { const r = await api<{ mockExamId: string }>("/api/exams/start", { body: { mode: "custom", paper: "ADVANCED", title: "Advanced challenge", formats, subject: subject || undefined, source: "ANY", count, minutesPerQuestion: mpq, chapterSlugs: [], minLevel: hard ? 4 : undefined } }); router.push(`/exam-check/${r.mockExamId}`); }
    catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  return (
    <section className="card card-pad space-y-5">
      <h2 className="h2">Set up a challenge</h2>
      <div className="grid gap-3 sm:grid-cols-2">{FORMATS.map(([k, l, about]) => { const on = formats.includes(k); return <button key={k} type="button" aria-pressed={on} disabled={!have[k]} onClick={() => setFormats(on ? formats.filter((x) => x !== k) : [...formats, k])} className={cn("rounded-xl border p-4 text-left transition disabled:opacity-50", on ? "border-violet-500 bg-violet-500/10" : "border-[var(--border)] hover:border-violet-400")}><span className="block font-semibold">{l}</span><span className="muted block text-xs">{about}</span><span className="mt-1 block text-xs">{have[k]} in the bank</span></button>; })}</div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><label className="label" htmlFor="a-sub">Subject</label><select id="a-sub" className="input" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">All subjects</option>{Object.entries(SUBJECT_META).map(([k, m]) => <option key={k} value={k}>{m.name}</option>)}</select></div>
        <div><label className="label" htmlFor="a-n">Questions</label><input id="a-n" type="number" className="input" min={3} max={60} value={count} onChange={(e) => setCount(Number(e.target.value))} /></div>
        <div><label className="label" htmlFor="a-m">Minutes for each</label><input id="a-m" type="number" className="input" min={0.5} max={6} step={0.5} value={mpq} onChange={(e) => setMpq(Number(e.target.value))} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-violet-500" checked={hard} onChange={(e) => setHard(e.target.checked)} /> Only level 4 and 5 questions, which mix several ideas</label>
      {err && <p className="text-sm text-rose-500" role="alert">{err}</p>}
      <button className="btn-violet" disabled={busy} onClick={start}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Timer size={16} />} Start, {Math.max(5, Math.round(count * mpq))} minutes</button>
    </section>
  );
}
