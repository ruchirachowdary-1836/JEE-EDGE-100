"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, Printer, Trash2 } from "lucide-react";
import { Inline, Rich } from "@/components/Rich";
import { api } from "@/lib/client";
import { unpack, type DocKind } from "@/lib/smart-notes";

function Quiz({ list, quiz }: { list: { q: string; a: string }[]; quiz: boolean }) {
  const [open, setOpen] = useState<Record<number, boolean>>({});
  return <div className="grid gap-3 md:grid-cols-2">{list.map((c, i) => <button key={i} type="button" aria-expanded={!!open[i]} onClick={() => setOpen((o) => ({ ...o, [i]: !o[i] }))} className="card card-pad card-lift text-left"><span className="block font-semibold"><Inline text={c.q} /></span>{open[i] ? <span className="fade-up mt-3 block border-t border-[var(--border)] pt-3 text-sm"><Inline text={c.a} /></span> : <span className="muted mt-3 block text-xs">{quiz ? "Say your answer, then tap to check" : "Tap to turn"}</span>}</button>)}</div>;
}
function Mind({ title, body }: { title: string; body: string }) {
  const branches: { t: string; kids: string[] }[] = [];
  for (const l of body.split("\n")) { const m = /^(\s*)-\s+(.*)$/.exec(l); if (!m) continue; if (m[1].length < 2) branches.push({ t: m[2], kids: [] }); else branches[branches.length - 1]?.kids.push(m[2]); }
  const tints = ["border-sky-400", "border-violet-400", "border-emerald-400", "border-amber-400", "border-pink-400"];
  return (
    <div className="card card-pad"><div className="mx-auto mb-6 w-fit rounded-full bg-electric-600 px-6 py-3 text-center font-display font-semibold text-white">{title}</div>
      <div className="grid gap-5 md:grid-cols-2">{branches.map((b, i) => <div key={i} className={`border-l-4 pl-4 ${tints[i % tints.length]}`}><div className="font-semibold"><Inline text={b.t} /></div><ul className="mt-2 space-y-1.5 text-sm">{b.kids.map((k, j) => <li key={j} className="flex gap-2"><span className="muted" aria-hidden>–</span><span><Inline text={k} /></span></li>)}</ul></div>)}</div></div>
  );
}

export function DocView({ id, title, kind, body }: { id: string; title: string; kind: DocKind; body: string }) {
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState(body);
  const [name, setName] = useState(title);
  const [sure, setSure] = useState(false);
  const [err, setErr] = useState("");
  const run = async (f: () => Promise<unknown>, after: () => void) => { setErr(""); try { await f(); after(); } catch (e) { setErr((e as Error).message); } };
  const list = kind === "CARDS" || kind === "QUIZ" ? unpack(body) : [];
  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap gap-2">
        <button className="btn-ghost" onClick={() => setEdit(!edit)}><Pencil size={15} /> {edit ? "Stop editing" : "Edit"}</button>
        <button className="btn-ghost" onClick={() => window.print()}><Printer size={15} /> Print</button>
        {sure ? <><button className="btn-ghost !text-rose-500" onClick={() => run(() => api(`/api/study-docs/${id}`, { method: "DELETE" }), () => { router.push("/smart-notes"); router.refresh(); })}>Delete for good</button><button className="btn-ghost" onClick={() => setSure(false)}>Keep it</button></> : <button className="btn-ghost" onClick={() => setSure(true)}><Trash2 size={15} /> Delete</button>}
      </div>
      {err && <p className="mb-3 text-sm text-rose-500" role="alert">{err}</p>}
      {edit ? <div className="card card-pad space-y-3"><input className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} aria-label="Title" /><textarea className="input min-h-80 font-mono text-sm" value={text} maxLength={60_000} onChange={(e) => setText(e.target.value)} aria-label="Notes" /><button className="btn-primary" onClick={() => run(() => api(`/api/study-docs/${id}`, { method: "PATCH", body: { title: name, body: text } }), () => { setEdit(false); router.refresh(); })}>Save changes</button></div>
        : list.length ? <Quiz list={list} quiz={kind === "QUIZ"} /> : kind === "MINDMAP" ? <Mind title={title} body={body} /> : <div className="card card-pad"><Rich text={body} /></div>}
    </div>
  );
}
