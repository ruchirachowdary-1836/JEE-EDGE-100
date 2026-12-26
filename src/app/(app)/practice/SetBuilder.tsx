"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Play } from "lucide-react";
import { api } from "@/lib/client";
import { BANDS } from "@/lib/practice";
import { cn, SUBJECT_META } from "@/lib/utils";

type Chapter = { slug: string; name: string; subject: string; topics: { slug: string; name: string }[] };
const TYPES = [["MCQ", "One correct"], ["MULTIPLE", "One or more correct"], ["NUMERICAL", "Numerical"], ["INTEGER", "Whole-number answer"], ["MATCH", "Matching lists"], ["PARAGRAPH", "Paragraph-based"]] as const;

export function SetBuilder({ chapters, start }: { chapters: Chapter[]; start: { subject?: string; chapter?: string; topic?: string; exam?: string; type?: string } }) {
  const router = useRouter();
  const home = chapters.find((c) => c.slug === start.chapter || c.topics.some((t) => t.slug === start.topic));
  const [subject, setSubject] = useState(home?.subject ?? start.subject ?? ""), [chapter, setChapter] = useState(home?.slug ?? ""), [topic, setTopic] = useState(start.topic ?? "");
  const [bands, setBands] = useState<string[]>([]), [types, setTypes] = useState<string[]>(TYPES.some(([k]) => k === start.type) ? [start.type!] : []);
  const [exam, setExam] = useState(["MAIN", "ADVANCED"].includes(start.exam ?? "") ? start.exam! : "ANY"), [source, setSource] = useState("ANY"), [only, setOnly] = useState("ALL"), [order, setOrder] = useState("ADAPTIVE");
  const [count, setCount] = useState(10), [timed, setTimed] = useState(false), [minutes, setMinutes] = useState(20), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const flip = (list: string[], set: (v: string[]) => void, k: string) => set(list.includes(k) ? list.filter((x) => x !== k) : [...list, k]);
  const pill = (on: boolean) => cn("rounded-xl border px-3 py-2 text-sm font-semibold transition", on ? "border-electric-500 bg-electric-500/15 text-electric-700 dark:text-electric-300" : "border-[var(--border)] hover:border-electric-400");
  const go = async () => {
    setBusy(true); setErr("");
    try { const r = await api<{ id: string }>("/api/practice/sets", { body: { subject: subject || undefined, chapters: chapter ? [chapter] : [], topics: topic ? [topic] : [], bands, types, exam, source, only, order, count, durationMin: timed ? minutes : null } }); router.push(`/practice/${r.id}`); }
    catch (e) { setErr((e as Error).message); setBusy(false); }
  };
  const pick = (id: string, label: string, value: string, set: (v: string) => void, items: (readonly [string, string])[], disabled = false) => <div><label className="label" htmlFor={id}>{label}</label><select id={id} className="input" value={value} disabled={disabled} onChange={(e) => set(e.target.value)}>{items.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>;
  return (
    <div className="card card-pad space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {pick("s-sub", "Subject", subject, (v) => { setSubject(v); setChapter(""); setTopic(""); }, [["", "All subjects"], ...Object.entries(SUBJECT_META).map(([k, m]) => [k, m.name] as const)])}
        {pick("s-ch", "Chapter", chapter, (v) => { setChapter(v); setTopic(""); }, [["", "All chapters"], ...chapters.filter((c) => !subject || c.subject === subject).map((c) => [c.slug, c.name] as const)])}
        {pick("s-top", "Topic", topic, setTopic, [["", "All topics"], ...(chapters.find((c) => c.slug === chapter)?.topics ?? []).map((t) => [t.slug, t.name] as const)], !chapter)}
      </div>
      <fieldset><legend className="label">Difficulty</legend><div className="flex flex-wrap gap-2">{BANDS.map((b) => <button key={b.key} type="button" aria-pressed={bands.includes(b.key)} className={pill(bands.includes(b.key))} onClick={() => flip(bands, setBands, b.key)}>{b.label}</button>)}</div><p className="muted mt-1 text-xs">Leave these off to let your scores decide.</p></fieldset>
      <fieldset><legend className="label">Question type</legend><div className="flex flex-wrap gap-2">{TYPES.map(([k, l]) => <button key={k} type="button" aria-pressed={types.includes(k)} className={pill(types.includes(k))} onClick={() => flip(types, setTypes, k)}>{l}</button>)}</div></fieldset>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {pick("s-exam", "Exam", exam, setExam, [["ANY", "Main and Advanced"], ["MAIN", "JEE Main"], ["ADVANCED", "JEE Advanced"]])}
        {pick("s-src", "Source", source, setSource, [["ANY", "All questions"], ["PRACTICE", "Practice questions"], ["PYQ", "Past questions"]])}
        {pick("s-only", "Show", only, setOnly, [["ALL", "Any question"], ["NEW", "Not tried yet"], ["WRONG", "Last answered wrong"], ["BOOKMARKED", "Bookmarked"]])}
        {pick("s-ord", "Choose by", order, setOrder, [["ADAPTIVE", "My scores (adaptive)"], ["RANDOM", "Random"]])}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-32"><label className="label" htmlFor="s-n">Questions</label><input id="s-n" type="number" min={1} max={60} className="input" value={count} onChange={(e) => setCount(Number(e.target.value))} /></div>
        <label className="flex items-center gap-2 pb-2.5 text-sm font-semibold"><input type="checkbox" className="accent-electric-500" checked={timed} onChange={(e) => setTimed(e.target.checked)} /> Set a time limit</label>
        {timed && <div className="w-32"><label className="label" htmlFor="s-min">Minutes</label><input id="s-min" type="number" min={1} max={240} className="input" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} /></div>}
        <button className="btn-primary ml-auto" disabled={busy} onClick={go}>{busy ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />} Start practice</button>
      </div>
      {err && <p className="text-sm text-rose-500" role="alert">{err}</p>}
    </div>
  );
}
