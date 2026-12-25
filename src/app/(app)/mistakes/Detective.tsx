"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, SearchCheck } from "lucide-react";
import { Inline } from "@/components/Rich";
import { api } from "@/lib/client";
import { shrink } from "@/lib/shrink";
import type { Diagnosis } from "@/lib/diagnose";

/** Error Detective: what probably went wrong, how to stop it, and where to practise. */
export function Detective({ e, ai, onUse }: { e: { questionId: string; category: string | null; causes: Diagnosis[]; question: { topic: { slug: string; name: string } | null } }; ai: boolean; onUse: (category: string) => void }) {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState("");
  const [image, setImage] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [found, setFound] = useState<{ kind: string; line: string; why: string; fix: string } | null>(null);
  const check = async () => { setBusy(true); setErr(""); try { setFound(await api("/api/ai/mistake", { body: { questionId: e.questionId, working, image } })); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); } };
  return (
    <section className="mt-3 rounded-xl border border-[var(--border)] p-3 text-sm" aria-label="Error Detective">
      <h3 className="mb-2 flex items-center gap-1.5 font-semibold"><SearchCheck size={15} className="text-violet-500" /> What probably went wrong</h3>
      <ul className="space-y-3">{e.causes.map((c) => <li key={c.kind}><div className="flex flex-wrap items-center gap-2"><strong>{c.kind}</strong>{e.category !== c.category && <button type="button" className="link text-xs" onClick={() => onUse(c.category)}>Yes, that was it</button>}</div><p className="muted"><Inline text={c.why} /></p><p><Inline text={c.fix} /></p></li>)}</ul>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">{e.question.topic && <Link href={`/path/${e.question.topic.slug}`} className="link">Practise {e.question.topic.name}</Link>}<Link href={`/doubts?q=${e.questionId}`} className="link">Guide me through it</Link>{ai && <button type="button" className="link" aria-expanded={open} onClick={() => setOpen(!open)}>Check my working with AI</button>}</div>
      {open && <div className="fade-up mt-3 space-y-2 border-t border-[var(--border)] pt-3">
        <textarea className="input min-h-24" maxLength={6000} value={working} onChange={(x) => setWorking(x.target.value)} placeholder="Type your working line by line" aria-label="Your working" />
        <label className="link block cursor-pointer text-xs">{image ? "Photo added. Choose another" : "Or add a photo of it"}<input type="file" accept="image/*" className="sr-only" onChange={async (x) => { const f = x.target.files?.[0]; if (f) try { setImage(await shrink(f)); } catch (y) { setErr((y as Error).message); } }} /></label>
        <button type="button" className="btn-primary !py-1.5 text-xs" disabled={busy || (working.trim().length < 10 && !image)} onClick={check}>{busy && <Loader2 size={13} className="animate-spin" />} Find my error</button>
        {found && <div className="fade-up rounded-lg bg-[var(--surface-2)] p-3" role="status"><strong>{found.kind}</strong><p className="mt-1"><Inline text={found.line} /></p><p className="mt-1"><Inline text={found.why} /></p><p className="mt-1 font-semibold"><Inline text={found.fix} /></p><p className="muted mt-2 text-xs">Written by AI. Compare it with the solution.</p></div>}
        {err && <p className="text-rose-500" role="alert">{err}</p>}
      </div>}
    </section>
  );
}
