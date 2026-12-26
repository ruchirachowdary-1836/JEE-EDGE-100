"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client";

export function AnnounceForm() {
  const router = useRouter();
  const [title, setTitle] = useState(""), [text, setText] = useState(""), [days, setDays] = useState(7), [err, setErr] = useState("");
  const go = async (e: FormEvent) => { e.preventDefault(); setErr(""); try { await api("/api/admin/announcements", { body: { title, body: text, days: days || null } }); setTitle(""); setText(""); router.refresh(); } catch (x) { setErr((x as Error).message); } };
  return (
    <form onSubmit={go} className="card card-pad space-y-3">
      <div><label className="label" htmlFor="at">Title</label><input id="at" className="input" value={title} onChange={(e) => setTitle(e.target.value)} minLength={3} maxLength={120} required /></div>
      <div><label className="label" htmlFor="ab">Message</label><textarea id="ab" className="input min-h-24" value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} /></div>
      <div><label className="label" htmlFor="ad">Show at the top of the home page for</label><select id="ad" className="input !w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))}>{[1, 3, 7, 14, 30].map((d) => <option key={d} value={d}>{d} {d === 1 ? "day" : "days"}</option>)}<option value={0}>No end date</option></select></div>
      {err && <p role="alert" className="text-sm text-rose-500">{err}</p>}<button className="btn-primary">Publish to all students</button>
    </form>
  );
}

export function RemoveAnnouncement({ id }: { id: string }) {
  const router = useRouter();
  const [err, setErr] = useState("");
  return <><button type="button" className="btn-ghost mt-3 !py-1 text-xs" onClick={async () => { try { await api(`/api/admin/announcements?id=${encodeURIComponent(id)}`, { method: "DELETE" }); router.refresh(); } catch (x) { setErr((x as Error).message); } }}>Remove</button>{err && <p role="alert" className="text-sm text-rose-500">{err}</p>}</>;
}
