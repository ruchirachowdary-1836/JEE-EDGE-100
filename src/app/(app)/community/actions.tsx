"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Copy, Flag, Send, ThumbsUp, Trash2 } from "lucide-react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";

const Err = ({ text }: { text: string }) => (text ? <p role="alert" className="text-sm text-rose-500">{text}</p> : null);
export type ChapterChoice = { subject: string; chapters: { slug: string; name: string }[] };

export function NewThread({ chapters, groupId, questionId, kind: startKind = "DOUBT", chapter = "" }: { chapters: ChapterChoice[]; groupId?: string; questionId?: string; kind?: string; chapter?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(!!questionId), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? "");
    setBusy(true); setErr("");
    try {
      const { id } = await api<{ id: string }>("/api/community/threads", { body: { kind: get("kind"), title: get("title"), body: get("body"), chapterSlug: get("chapter") || undefined, groupId, questionId } });
      router.push(`/community/${id}`);
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  if (!open) return <button type="button" className="btn-primary" onClick={() => setOpen(true)}>Start a discussion</button>;
  return (
    <form onSubmit={submit} className="card card-pad space-y-3">
      <h2 className="h2">Start a discussion</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="kind">What is it?</label><select id="kind" name="kind" className="input" defaultValue={startKind}><option value="DOUBT">A doubt</option><option value="DISCUSSION">A discussion</option>{questionId && <option value="SOLUTION">Another way to solve this question</option>}</select></div>
        {!questionId && <div><label className="label" htmlFor="chapter">Chapter</label><select id="chapter" name="chapter" className="input" defaultValue={chapter}><option value="">General</option>{chapters.map((s) => <optgroup key={s.subject} label={s.subject}>{s.chapters.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</optgroup>)}</select></div>}
      </div>
      <div><label className="label" htmlFor="title">Title</label><input id="title" name="title" className="input" required minLength={5} maxLength={140} placeholder="Why is tension zero at the top?" /></div>
      <div><label className="label" htmlFor="body">Details</label><textarea id="body" name="body" className="input min-h-32" required minLength={10} maxLength={5000} placeholder="Say what you tried and where you got stuck. Put maths between $ signs, like $x^2$." /></div>
      <Err text={err} />
      <div className="flex gap-2"><button className="btn-primary" disabled={busy}><Send size={16} /> {busy ? "Posting…" : "Post"}</button><button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}

export function ReplyForm({ threadId }: { threadId: string }) {
  const router = useRouter();
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr("");
    try { await api(`/api/community/threads/${threadId}`, { body: { body: text } }); setText(""); router.refresh(); } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="card card-pad space-y-3">
      <label className="label" htmlFor="reply">Your reply</label>
      <textarea id="reply" className="input min-h-28" value={text} onChange={(e) => setText(e.target.value)} required maxLength={5000} placeholder="Explain the idea, step by step. Put maths between $ signs." />
      <Err text={err} /><button className="btn-primary" disabled={busy || text.trim().length < 2}><Send size={16} /> {busy ? "Posting…" : "Post reply"}</button>
    </form>
  );
}

export function PostActions({ threadId, replyId, mine, votes, voted, canDelete }: { threadId?: string; replyId?: string; mine: boolean; votes?: number; voted?: boolean; canDelete?: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(!!voted), [n, setN] = useState(votes ?? 0), [asking, setAsking] = useState<"" | "report" | "delete">(""), [reason, setReason] = useState(""), [msg, setMsg] = useState(""), [err, setErr] = useState("");
  const run = async (fn: () => Promise<void>) => { setErr(""); try { await fn(); } catch (x) { setErr((x as Error).message); } };
  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {votes !== undefined && (mine ? <span className="muted text-xs">{n} found this helpful</span> : <button type="button" aria-pressed={on} className={cn("btn-ghost !py-1 text-xs", on && "!border-electric-500 !text-electric-500")} onClick={() => run(async () => { const r = await api<{ votes: number }>(`/api/community/replies/${replyId}`, { body: { on: !on } }); setOn(!on); setN(r.votes); })}><ThumbsUp size={14} /> Helpful {n > 0 && n}</button>)}
        {!mine && <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => setAsking(asking === "report" ? "" : "report")}><Flag size={14} /> Report</button>}
        {mine && canDelete && <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => setAsking("delete")}><Trash2 size={14} /> Delete</button>}
      </div>
      {asking === "report" && <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await api("/api/community/report", { body: { threadId, replyId, reason } }); setAsking(""); setMsg("Thank you. A moderator will look at it."); }); }}><input className="input !w-auto flex-1" aria-label="What is wrong with this post?" placeholder="What is wrong with this post?" value={reason} onChange={(e) => setReason(e.target.value)} minLength={3} maxLength={500} required /><button className="btn-primary">Send report</button></form>}
      {asking === "delete" && <div className="flex flex-wrap items-center gap-2 text-sm"><span>Delete this for good?</span><button type="button" className="btn-ghost !border-rose-500 !py-1 !text-rose-500" onClick={() => run(async () => { await api(replyId ? `/api/community/replies/${replyId}` : `/api/community/threads/${threadId}`, { method: "DELETE" }); if (replyId) router.refresh(); else { router.push("/community"); router.refresh(); } })}>Delete</button><button type="button" className="btn-ghost !py-1" onClick={() => setAsking("")}>Keep it</button></div>}
      {msg && <p role="status" className="text-sm text-emerald-600 dark:text-emerald-400">{msg}</p>}<Err text={err} />
    </div>
  );
}

export function GroupForms() {
  const router = useRouter();
  const [name, setName] = useState(""), [code, setCode] = useState(""), [err, setErr] = useState("");
  const go = (b: object) => async (e: FormEvent) => { e.preventDefault(); setErr(""); try { const { id } = await api<{ id: string }>("/api/community/groups", { body: b }); router.push(`/community/groups/${id}`); } catch (x) { setErr((x as Error).message); } };
  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <form className="card card-pad space-y-3" onSubmit={go({ action: "create", name })}><label className="label" htmlFor="gname">Start a group</label><input id="gname" className="input" placeholder="Group name" value={name} onChange={(e) => setName(e.target.value)} minLength={3} maxLength={60} required /><button className="btn-primary">Create group</button></form>
        <form className="card card-pad space-y-3" onSubmit={go({ action: "join", code })}><label className="label" htmlFor="gcode">Join with a code</label><input id="gcode" className="input font-mono uppercase" placeholder="8-letter code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={8} required autoCapitalize="characters" /><button className="btn-primary">Join group</button></form>
      </div>
      <Err text={err} />
    </div>
  );
}

export function GroupTools({ id, code }: { id: string; code: string }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false), [sure, setSure] = useState(false), [err, setErr] = useState("");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" className="btn-ghost font-mono" onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true), () => setErr("Copy the code by hand."))}><Copy size={14} /> {copied ? "Copied" : code}</button>
      {sure ? <><button type="button" className="btn-ghost !border-rose-500 !text-rose-500" onClick={async () => { try { await api("/api/community/groups", { body: { action: "leave", groupId: id } }); router.push("/community?view=groups"); router.refresh(); } catch (x) { setErr((x as Error).message); } }}>Yes, leave</button><button type="button" className="btn-ghost" onClick={() => setSure(false)}>Stay</button></> : <button type="button" className="btn-ghost" onClick={() => setSure(true)}>Leave group</button>}
      <Err text={err} />
    </div>
  );
}
