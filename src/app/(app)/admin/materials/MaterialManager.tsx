"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Loader2, Trash2, Upload } from "lucide-react";
import { MAX_FILE_BYTES, type MaterialRow } from "@/lib/materials";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { ChapterPicker, type ChapterOption } from "../ChapterPicker";

type Row = MaterialRow & { where: string; published: boolean };

export function MaterialManager({ rows, chapters }: { rows: Row[]; chapters: ChapterOption[] }) {
  const router = useRouter();
  const [f, setF] = useState({ title: "", description: "", chapterId: "", topicId: "", url: "" });
  const [kind, setKind] = useState<"file" | "link">("file");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const picked = kind === "file" ? file.current?.files?.[0] : undefined;
    if (kind === "file" && !picked) return setMsg({ ok: false, text: "Choose a file." });
    if (picked && picked.size > MAX_FILE_BYTES) return setMsg({ ok: false, text: "Files can be up to 5 MB." });
    const form = new FormData();
    Object.entries(f).forEach(([k, v]) => form.set(k, k === "url" && kind === "file" ? "" : v));
    if (picked) form.set("file", picked);
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/admin/materials", { method: "POST", body: form });
      if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? `Request failed (${res.status})`);
      setMsg({ ok: true, text: "Added as a draft. Publish it to show it to students." });
      setF({ ...f, title: "", description: "", url: "" });
      if (file.current) file.current.value = "";
      router.refresh();
    } catch (x) { setMsg({ ok: false, text: (x as Error).message }); } finally { setBusy(false); }
  };
  const change = async (fn: () => Promise<unknown>) => { setMsg(null); try { await fn(); router.refresh(); } catch (x) { setMsg({ ok: false, text: (x as Error).message }); } };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[380px_1fr]">
      <form onSubmit={submit} className="card card-pad space-y-4">
        <h2 className="h2">Add material</h2>
        <label className="block text-sm font-semibold">Title<input className="input mt-1" maxLength={160} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></label>
        <label className="block text-sm font-semibold">Description <span className="muted font-normal">(optional)</span><textarea className="input mt-1" maxLength={1000} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></label>
        <ChapterPicker chapters={chapters} chapterId={f.chapterId} topicId={f.topicId} onChange={(v) => setF({ ...f, ...v })} />
        <div className="flex gap-4 text-sm" role="radiogroup" aria-label="Kind of material">{([["file", "File"], ["link", "Link"]] as const).map(([k, l]) => <label key={k} className="flex items-center gap-2"><input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} className="accent-electric-500" /> {l}</label>)}</div>
        {kind === "file" ? <label className="block text-sm font-semibold">PDF, PNG or JPEG, up to 5 MB<input ref={file} type="file" accept="application/pdf,image/png,image/jpeg" className="mt-1 block w-full text-sm" /></label>
          : <label className="block text-sm font-semibold">Address<input className="input mt-1" type="url" placeholder="https://" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} /></label>}
        <button className="btn-primary" disabled={busy || f.title.trim().length < 3 || !f.chapterId}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} Add</button>
        {msg && <p role="status" className={msg.ok ? "text-sm text-emerald-600 dark:text-emerald-400" : "text-sm text-rose-500"}>{msg.text}</p>}
      </form>
      <div className="space-y-3">
        {rows.length === 0 && <p className="muted card card-pad text-sm">Nothing uploaded yet.</p>}
        {rows.map((r) => (
          <div key={r.id} className="card flex flex-wrap items-center gap-3 p-4">
            <div className="min-w-0 flex-1"><div className="muted text-xs">{r.where}</div><a className="link font-semibold" href={r.kind === "FILE" ? `/api/materials/${r.id}` : r.url!} {...(r.kind === "LINK" ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{r.title}</a></div>
            <button className={cn("chip", r.published ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : "bg-slate-500/15")} onClick={() => change(() => api("/api/admin/materials", { method: "PATCH", body: { id: r.id, publishStatus: r.published ? "DRAFT" : "PUBLISHED" } }))}>{r.published ? "Published" : "Draft, click to publish"}</button>
            <button className="btn-ghost !p-2 hover:!text-rose-500" aria-label={`Delete ${r.title}`} onClick={() => { if (confirm(`Delete “${r.title}”? This cannot be undone.`)) void change(() => api(`/api/admin/materials?id=${encodeURIComponent(r.id)}`, { method: "DELETE" })); }}><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}
