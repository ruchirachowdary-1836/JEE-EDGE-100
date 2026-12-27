"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Loader2, Play, Target } from "lucide-react";
import { api } from "@/lib/client";
import { cn, SUBJECT_META } from "@/lib/utils";

type T = { slug: string; name: string; chapter: string; chapterName: string; subject: string; counts: { d: string; t: string; n: number }[] };

export function QuizForm({ topics, weak }: { topics: T[]; weak: string[] }) {
  const router = useRouter();
  const [f, setF] = useState({ weak: false, subject: "", chapter: "", topic: "", difficulty: "", type: "", count: 10, minutes: 20 });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const inScope = topics.filter((t) => (f.weak ? weak.includes(t.slug) : (!f.subject || t.subject === f.subject) && (!f.chapter || t.chapter === f.chapter) && (!f.topic || t.slug === f.topic)));
  const pool = inScope.reduce((a, t) => a + t.counts.filter((c) => (!f.difficulty || c.d === f.difficulty) && (!f.type || c.t === f.type)).reduce((x, c) => x + c.n, 0), 0);
  const chapters = useMemo(() => [...new Map(topics.filter((t) => !f.subject || t.subject === f.subject).map((t) => [t.chapter, t.chapterName])).entries()], [topics, f.subject]);
  const n = Math.min(f.count, pool);
  const title = f.weak ? "Quiz: weak topics" : `Quiz: ${topics.find((t) => t.slug === f.topic)?.name ?? chapters.find(([s]) => s === f.chapter)?.[1] ?? SUBJECT_META[f.subject]?.name ?? "all subjects"}`;
  const start = async () => {
    setBusy(true); setErr("");
    try {
      const r = await api<{ mockExamId: string }>("/api/exams/start", { body: { mode: "custom", title: title.slice(0, 120), chapterSlugs: f.chapter && !f.weak ? [f.chapter] : [], subject: (!f.weak && f.subject) || undefined, topicSlug: (!f.weak && f.topic) || undefined, topicSlugs: f.weak ? weak : undefined, difficulty: f.difficulty || undefined, type: f.type || undefined, count: f.count, minutesPerQuestion: Math.min(6, Math.max(0.5, f.minutes / Math.max(1, n))) } });
      router.push(`/exam-check/${r.mockExamId}`);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  const sel = (id: keyof typeof f, label: string, any: string, opts: [string, string][], also: Partial<typeof f> = {}) => (
    <div className="min-w-0"><label className="label" htmlFor={`qz-${id}`}>{label}</label><select id={`qz-${id}`} className="input" value={String(f[id])} onChange={(e) => set({ [id]: e.target.value, ...also })}><option value="">{any}</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
  );
  return (
    <div className="card card-pad space-y-5">
      <button type="button" aria-pressed={f.weak} disabled={!weak.length} onClick={() => set({ weak: !f.weak })} className={cn("flex w-full items-center gap-3 rounded-xl border p-4 text-left transition", f.weak ? "border-electric-500 bg-electric-500/10" : "border-[var(--border)] hover:border-electric-400", !weak.length && "opacity-60")}>
        <Target className="shrink-0 text-electric-500" /><span><span className="block font-semibold">Use my weak topics</span><span className="muted text-sm">{weak.length ? `${weak.length} ${weak.length === 1 ? "topic" : "topics"} where your score is under 65` : "Opens after you have answered some questions"}</span></span>
      </button>
      {!f.weak && <div className="grid gap-3 sm:grid-cols-3">
        {sel("subject", "Subject", "All subjects", Object.entries(SUBJECT_META).map(([k, v]) => [k, v.name]), { chapter: "", topic: "" })}
        {sel("chapter", "Chapter", "All chapters", chapters, { topic: "" })}
        {sel("topic", "Topic", f.chapter ? "All topics" : "Pick a chapter first", topics.filter((t) => f.chapter && t.chapter === f.chapter).map((t) => [t.slug, t.name]))}
      </div>}
      <div className="grid gap-3 sm:grid-cols-2">
        {sel("difficulty", "Difficulty", "Mixed", [["EASY", "Easy"], ["MEDIUM", "Medium"], ["HARD", "Hard"]])}
        {sel("type", "Question type", "Both", [["MCQ", "Single correct"], ["NUMERICAL", "Numerical answer"]])}
        <div><label className="label" htmlFor="qz-count">Questions: {f.count}</label><input id="qz-count" type="range" min={3} max={50} value={f.count} onChange={(e) => set({ count: Number(e.target.value), minutes: Math.round(Number(e.target.value) * 2) })} className="w-full accent-electric-500" /></div>
        <div><label className="label" htmlFor="qz-min">Time: {f.minutes} minutes</label><input id="qz-min" type="range" min={5} max={180} value={f.minutes} onChange={(e) => set({ minutes: Number(e.target.value) })} className="w-full accent-electric-500" /></div>
      </div>
      <p className="text-sm" role="status">{pool < 3 ? `Only ${pool} ${pool === 1 ? "question matches" : "questions match"}. Widen the choice to at least 3.` : `${pool} questions match. Your quiz will have ${n}, marked +4 and −1.`}</p>
      {err && <p className="text-sm text-rose-500" role="alert">{err}</p>}
      <button className="btn-primary" disabled={busy || pool < 3} onClick={start}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />} Start quiz</button>
      <p className="muted text-xs">Every question comes from the site&apos;s own bank and has a worked solution. None is made up on the spot.</p>
    </div>
  );
}
