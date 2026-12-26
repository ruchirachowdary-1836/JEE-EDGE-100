"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { FileUp, ImagePlus, Loader2, WandSparkles } from "lucide-react";
import { api } from "@/lib/client";
import { shrink } from "@/lib/shrink";
import type { AiState } from "@/lib/ai";
import { DOC_KINDS, type DocKind } from "@/lib/smart-notes";
import { cn } from "@/lib/utils";

export function Maker({ ai, topics }: { ai: AiState; topics: { slug: string; name: string; chapter: string }[] }) {
  const router = useRouter();
  const [from, setFrom] = useState<"text" | "topic">("text");
  const [kind, setKind] = useState<DocKind>("REVISION");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [topic, setTopic] = useState("");
  const [image, setImage] = useState<string>();
  const [useAi, setUseAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const txt = useRef<HTMLInputElement>(null), pic = useRef<HTMLInputElement>(null);
  const chapters = [...new Set(topics.map((t) => t.chapter))];

  const load = async (f?: File) => {
    if (!f) return;
    if (f.size > 200_000) return setErr("Use a text file under 200 KB.");
    const t = await f.text();
    if (t.includes("\u0000")) return setErr("This is not a plain text file. Copy the text out of it and paste it here.");
    setErr(""); setText(t.slice(0, 40_000)); if (!title) setTitle(f.name.replace(/\.\w+$/, ""));
  };
  const make = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      const name = title.trim() || topics.find((t) => from === "topic" && t.slug === topic)?.name || DOC_KINDS[kind];
      const r = await api<{ id: string }>("/api/study-docs", { body: { title: name, kind, useAi, text: from === "text" ? text : "", topic: from === "topic" ? topic : undefined, image: from === "text" ? image : undefined } });
      router.push(`/smart-notes/${r.id}`);
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  return (
    <form onSubmit={make} className="card card-pad space-y-5">
      <div className="flex gap-2" role="radiogroup" aria-label="Start from">{([["text", "My own notes"], ["topic", "A topic on this site"]] as const).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={from === k} onClick={() => setFrom(k)} className={cn("btn-ghost flex-1", from === k && "!border-electric-500 !text-electric-600 dark:!text-electric-300")}>{l}</button>)}</div>
      {from === "text" ? <div>
        <label className="label" htmlFor="sn-text">Your notes</label>
        <textarea id="sn-text" className="input min-h-52" maxLength={40_000} value={text} onChange={(e) => setText(e.target.value)} placeholder={"Paste or type your notes. Headings on their own line, definitions like “Impulse is the change in momentum”, and formulas like F = ma work best."} />
        <div className="mt-2 flex flex-wrap items-center gap-2"><button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => txt.current?.click()}><FileUp size={14} /> Open a text file</button><input ref={txt} type="file" accept=".txt,.md,text/plain" hidden onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ""; }} />
          {ai.on && useAi && <><button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => pic.current?.click()}><ImagePlus size={14} /> {image ? "Change photo" : "Add a photo"}</button><input ref={pic} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) try { setImage(await shrink(f)); } catch (x) { setErr((x as Error).message); } }} />{image && <button type="button" className="link text-xs" onClick={() => setImage(undefined)}>Remove photo</button>}</>}</div>
      </div> : <div><label className="label" htmlFor="sn-topic">Topic</label><select id="sn-topic" className="input" required value={topic} onChange={(e) => setTopic(e.target.value)}><option value="">Choose a topic</option>{chapters.map((c) => <optgroup key={c} label={c}>{topics.filter((t) => t.chapter === c).map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</optgroup>)}</select></div>}
      <fieldset><legend className="label">Make</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{(Object.keys(DOC_KINDS) as DocKind[]).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={cn("rounded-xl border p-3 text-sm font-semibold transition active:scale-95", kind === k ? "border-electric-500 bg-electric-500/10" : "border-[var(--border)] hover:border-electric-400")}>{DOC_KINDS[k]}</button>)}</div></fieldset>
      <div><label className="label" htmlFor="sn-title">Title (optional)</label><input id="sn-title" className="input" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      {ai.on ? <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 accent-electric-500" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} /><span><strong>Write it with AI</strong><span className="muted block">Uses 1 of the {Math.max(0, ai.limit - ai.used)} requests you have left today, and sends your notes to {ai.company}. Without it, lines are picked from your text as they are.</span></span></label>
        : <p className="muted text-sm">Lines are picked from your text exactly as you wrote them. Nothing is added.</p>}
      {err && <p className="text-sm text-rose-500" role="alert">{err}</p>}
      <button className="btn-primary" disabled={busy || (from === "text" ? text.trim().length < 40 && !image : !topic)}>{busy ? <Loader2 size={16} className="animate-spin" /> : <WandSparkles size={16} />} Make {DOC_KINDS[kind].toLowerCase()}</button>
    </form>
  );
}
