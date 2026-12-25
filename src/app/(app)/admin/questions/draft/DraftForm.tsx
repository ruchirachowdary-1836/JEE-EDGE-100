"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/client";

export function DraftForm({ chapters, left }: { chapters: { slug: string; name: string; topics: { slug: string; name: string }[] }[]; left: number }) {
  const [topicSlug, setTopic] = useState(chapters[0]?.topics[0]?.slug ?? ""), [level, setLevel] = useState(3), [type, setType] = useState("MCQ"), [count, setCount] = useState(3), [wish, setWish] = useState("");
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [out, setOut] = useState<{ saved: number; dropped: string[] } | null>(null);
  const chapter = chapters.find((c) => c.topics.some((t) => t.slug === topicSlug));
  const go = async (e: FormEvent) => { e.preventDefault(); setBusy(true); setErr(""); setOut(null); try { setOut(await api("/api/admin/ai", { body: { action: "draft", topicSlug, level, type, count, wish } })); } catch (x) { setErr((x as Error).message); } setBusy(false); };
  return (
    <form onSubmit={go} className="card card-pad max-w-2xl space-y-4">
      <div><label className="label" htmlFor="t">Topic</label><select id="t" className="input" value={topicSlug} onChange={(e) => setTopic(e.target.value)}>{chapters.map((c) => <optgroup key={c.slug} label={c.name}>{c.topics.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</optgroup>)}</select></div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div><label className="label" htmlFor="l">Level</label><select id="l" className="input" value={level} onChange={(e) => setLevel(Number(e.target.value))}>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>Level {n}</option>)}</select></div>
        <div><label className="label" htmlFor="y">Type</label><select id="y" className="input" value={type} onChange={(e) => setType(e.target.value)}><option value="MCQ">Single correct</option><option value="NUMERICAL">Numerical</option></select></div>
        <div><label className="label" htmlFor="n">How many</label><select id="n" className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></div>
      </div>
      <div><label className="label" htmlFor="w">Anything special? (optional)</label><input id="w" className="input" value={wish} maxLength={500} onChange={(e) => setWish(e.target.value)} placeholder="Combine friction with circular motion" /></div>
      <div className="flex flex-wrap items-center gap-3"><button className="btn-violet" disabled={busy || !left}>{busy && <Loader2 size={16} className="animate-spin" />} {busy ? "Writing and checking…" : "Write drafts"}</button><span className="muted text-xs">{left} AI requests left today</span></div>
      {err && <p role="alert" className="text-sm text-rose-500">{err}</p>}
      {out && <div role="status" className="space-y-1 text-sm"><p><strong>{out.saved}</strong> {out.saved === 1 ? "draft" : "drafts"} saved. {chapter && <Link className="link" href={`/admin/questions?chapter=${chapter.slug}&review=PENDING`}>Review them</Link>}</p>{out.dropped.map((d) => <p key={d} className="muted">{d} It was not saved.</p>)}</div>}
    </form>
  );
}
