"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/client";
import { Inline } from "@/components/Rich";

export function Versions({ current, rows }: { current: number; rows: { id: string; version: number; by: string; at: string; data: { statement: string } }[] }) {
  const router = useRouter();
  const [err, setErr] = useState(""), [busy, setBusy] = useState("");
  const restore = async (r: (typeof rows)[number]) => { setBusy(r.id); setErr(""); try { await api("/api/admin/questions", { method: "PUT", body: r.data }); router.refresh(); } catch (e) { setErr((e as Error).message); } setBusy(""); };
  return (
    <div className="card card-pad">
      <h2 className="h2">Earlier versions</h2><p className="muted text-sm">This is version {current}. Putting an old one back keeps this one in the list.</p>
      {rows.length === 0 ? <p className="muted mt-3 text-sm">No changes yet.</p> : <ul className="mt-3 divide-y divide-[var(--border)]">{rows.map((r) => <li key={r.id} className="py-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><span><strong>Version {r.version}</strong> <span className="muted">replaced by {r.by}, {r.at}</span></span><button type="button" className="btn-ghost !py-1 text-xs" disabled={!!busy} onClick={() => restore(r)}>{busy === r.id ? "Restoring…" : "Put back"}</button></div><p className="muted mt-1 line-clamp-2"><Inline text={r.data.statement} /></p></li>)}</ul>}
      {err && <p role="alert" className="text-sm text-rose-500">{err}</p>}
    </div>
  );
}

export function CheckWithAI({ id }: { id: string }) {
  const [out, setOut] = useState<{ myAnswer: string; agrees: boolean; problems: string[] } | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  return (
    <div className="card card-pad">
      <h2 className="h2">Second opinion</h2><p className="muted mb-3 text-sm">The AI solves the saved question itself and compares answers. It can be wrong, so use it to find questions worth a closer look.</p>
      <button type="button" className="btn-ghost" disabled={busy} onClick={async () => { setBusy(true); setErr(""); try { setOut(await api("/api/admin/ai", { body: { action: "check", questionId: id } })); } catch (e) { setErr((e as Error).message); } setBusy(false); }}>{busy && <Loader2 size={15} className="animate-spin" />} {busy ? "Solving…" : "Check with AI"}</button>
      {out && <div className="mt-3 space-y-2 text-sm" role="status"><p className={out.agrees ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"}><strong>{out.agrees ? "It agrees with the stored answer." : "It does not agree with the stored answer."}</strong></p><p>Its answer: <Inline text={out.myAnswer} /></p>{out.problems.length > 0 && <ul className="list-disc space-y-1 pl-5">{out.problems.map((p) => <li key={p}><Inline text={p} /></li>)}</ul>}</div>}
      {err && <p role="alert" className="mt-2 text-sm text-rose-500">{err}</p>}
    </div>
  );
}
