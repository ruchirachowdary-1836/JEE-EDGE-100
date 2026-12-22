"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, RotateCw } from "lucide-react";
import { cn, SUBJECT_META } from "@/lib/utils";
import { useStudent, markRevised, saveStudent, REV_LADDER, DAY } from "@site/lib/student";

type Ch = { slug: string; name: string; subject: string };

export function RevisionScheduler({ chapters }: { chapters: Ch[] }) {
  const s = useStudent();
  const [subject, setSubject] = useState("");
  if (!s) return null;
  const now = Date.now();
  const rev = s.revisions;
  const inSubj = chapters.filter((c) => !subject || c.subject === subject);
  const due = inSubj.filter((c) => rev[c.slug] && rev[c.slug].due <= now).sort((a, b) => rev[a.slug].due - rev[b.slug].due);
  const upcoming = inSubj.filter((c) => rev[c.slug] && rev[c.slug].due > now).sort((a, b) => rev[a.slug].due - rev[b.slug].due);
  const fresh = inSubj.filter((c) => !rev[c.slug]);
  const mastered = chapters.filter((c) => (rev[c.slug]?.stage ?? 0) >= REV_LADDER.length - 1).length;
  const when = (t: number) => { const d = Math.ceil((t - now) / DAY); return d <= 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`; };
  const overdue = (t: number) => Math.floor((now - t) / DAY);
  const Stage = ({ slug }: { slug: string }) => (
    <div className="flex gap-0.5" title="Revision ladder: 1 · 3 · 7 · 15 · 30 days">{REV_LADDER.map((_, k) => <span key={k} className={cn("h-1.5 w-4 rounded-full", (rev[slug]?.stage ?? -1) >= k ? "bg-emerald-500" : "bg-[var(--surface-2)]")} />)}</div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {["", "physics", "chemistry", "mathematics"].map((x) => <button key={x} onClick={() => setSubject(x)} className={cn("btn-ghost !py-1.5 text-sm", subject === x && "!border-electric-500 !text-electric-500")}>{x ? SUBJECT_META[x].name : "All"}</button>)}
        <span className="muted ml-auto text-sm">{Object.keys(rev).length} chapters in rotation · {mastered} on the 30-day rung</span>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card card-pad">
          <div className="h2 mb-3 flex items-center gap-2"><RotateCw size={18} className="text-rose-500" /> Due now ({due.length})</div>
          {due.length === 0 ? <p className="muted text-sm">Nothing due. Add chapters you have finished from the list below.</p> : (
            <ul className="space-y-2">{due.map((c) => (
              <li key={c.slug} className="flex items-center gap-3 rounded-xl border border-[var(--border)] p-3">
                <div className="min-w-0 flex-1"><Link href={`/chapter/${c.slug}`} className="font-semibold hover:underline">{c.name}</Link><div className="flex items-center gap-2 text-xs"><span style={{ color: SUBJECT_META[c.subject].color }}>{SUBJECT_META[c.subject].name}</span>{overdue(rev[c.slug].due) > 0 && <span className="text-rose-500">{overdue(rev[c.slug].due)} days overdue</span>}<Stage slug={c.slug} /></div></div>
                <button className="btn-primary !px-3 !py-1.5 text-xs" onClick={() => markRevised(c.slug)}><CheckCircle2 size={14} /> Revised</button>
              </li>
            ))}</ul>
          )}
        </div>
        <div className="card card-pad">
          <div className="h2 mb-3">Coming up</div>
          {upcoming.length === 0 ? <p className="muted text-sm">No scheduled revisions yet.</p> : (
            <ul className="max-h-80 space-y-1.5 overflow-y-auto text-sm">{upcoming.map((c) => (
              <li key={c.slug} className="flex items-center gap-3"><span className="min-w-0 flex-1 truncate">{c.name}</span><Stage slug={c.slug} /><span className="muted w-24 text-right text-xs">{when(rev[c.slug].due)}</span></li>
            ))}</ul>
          )}
        </div>
      </div>
      <div className="card card-pad">
        <div className="h2 mb-1">Add a finished chapter to the rotation</div>
        <p className="muted mb-3 text-sm">Click a chapter once you have completed it. It comes back after 1 day, then 3, 7, 15 and 30 days — the spacing that moves material into long-term memory.</p>
        <div className="flex flex-wrap gap-1">
          {fresh.map((c) => <button key={c.slug} onClick={() => markRevised(c.slug)} className="chip border border-[var(--border)] hover:border-electric-400" style={{ color: SUBJECT_META[c.subject].color }}>+ {c.name}</button>)}
          {!fresh.length && <span className="muted text-sm">Every chapter is in rotation.</span>}
        </div>
        {Object.keys(rev).length > 0 && <button className="link mt-4 text-xs" onClick={() => window.confirm("Clear the whole revision schedule?") && saveStudent({ revisions: {} })}>Reset schedule</button>}
      </div>
    </div>
  );
}
