"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Inline, Rich } from "@/components/Rich";
import { api } from "@/lib/client";
import { ChapterPicker, type ChapterOption } from "../ChapterPicker";
import { StatusControl } from "../StatusControl";

type Row = { id: string; front: string; back: string; chapterId: string; topicId: string | null; chapter: string; publishStatus: string; reviewStatus: string };
const BLANK = { id: "", front: "", back: "", chapterId: "", topicId: "" };

export function CardManager({ rows, chapters }: { rows: Row[]; chapters: ChapterOption[] }) {
  const router = useRouter();
  const [f, setF] = useState(BLANK);
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, text: done }); router.refresh(); return true; } catch (e) { setMsg({ ok: false, text: (e as Error).message }); return false; } finally { setBusy(false); }
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const { id, topicId, ...rest } = f;
    if (await run(() => api("/api/admin/cards", { method: "PUT", body: { ...rest, topicId: topicId || null, ...(id ? { id } : {}) } }), id ? "Card saved." : "Card added as a draft. Publish it below when it is ready.")) setF({ ...BLANK, chapterId: f.chapterId, topicId: f.topicId });
  };
  const list = rows.filter((r) => !q || `${r.front} ${r.back} ${r.chapter}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[380px_1fr]">
      <form onSubmit={save} className="card card-pad space-y-4 lg:sticky lg:top-6">
        <h2 className="h2">{f.id ? "Edit card" : "New card"}</h2>
        <ChapterPicker chapters={chapters} chapterId={f.chapterId} topicId={f.topicId} onChange={(v) => setF({ ...f, ...v })} />
        <label className="block text-sm font-semibold">Question<textarea className="input mt-1 min-h-[80px]" value={f.front} maxLength={1000} onChange={(e) => setF({ ...f, front: e.target.value })} /></label>
        <label className="block text-sm font-semibold">Answer<textarea className="input mt-1 min-h-[120px]" value={f.back} maxLength={4000} onChange={(e) => setF({ ...f, back: e.target.value })} /></label>
        <p className="muted text-xs">Write formulas between dollar signs, for example $F = ma$.</p>
        {f.back && <div className="rounded-xl border border-[var(--border)] p-3 text-sm"><div className="mb-2 font-semibold"><Inline text={f.front} /></div><Rich text={f.back} /></div>}
        <div className="flex gap-2"><button className="btn-primary" disabled={busy || !f.chapterId || !f.front.trim() || !f.back.trim()}><Plus size={15} /> {f.id ? "Save" : "Add card"}</button>{f.id && <button type="button" className="btn-ghost" onClick={() => setF(BLANK)}>Cancel</button>}</div>
        {msg && <p role="status" className={msg.ok ? "text-sm text-emerald-600 dark:text-emerald-400" : "text-sm text-rose-500"}>{msg.text}</p>}
      </form>
      <div className="space-y-3">
        <input className="input" aria-label="Search cards" placeholder="Search cards" value={q} onChange={(e) => setQ(e.target.value)} />
        {list.length === 0 && <p className="muted card card-pad text-sm">No cards match.</p>}
        {list.map((r) => (
          <div key={r.id} className="card p-4">
            <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="muted text-xs">{r.chapter}</div><div className="font-semibold"><Inline text={r.front} /></div></div>
              <div className="flex shrink-0 gap-1"><button className="btn-ghost !p-2" aria-label="Edit card" onClick={() => { setF({ id: r.id, front: r.front, back: r.back, chapterId: r.chapterId, topicId: r.topicId ?? "" }); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Pencil size={14} /></button>
                <button className="btn-ghost !p-2 hover:!text-rose-500" aria-label="Delete card" disabled={busy} onClick={() => { if (confirm("Delete this card for every student?")) void run(() => api(`/api/admin/cards?id=${encodeURIComponent(r.id)}`, { method: "DELETE" }), "Card deleted."); }}><Trash2 size={14} /></button></div></div>
            <div className="muted my-2 text-sm"><Rich text={r.back} /></div>
            <StatusControl key={r.publishStatus + r.reviewStatus} model="conceptCard" id={r.id} publishStatus={r.publishStatus} reviewStatus={r.reviewStatus} compact />
          </div>
        ))}
      </div>
    </div>
  );
}
