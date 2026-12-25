"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, ExternalLink, Info } from "lucide-react";
import { KEY_DATES, NEWS, NEWS_CHECKED } from "@content/news-2027";
import { cn, fmtDate } from "@/lib/utils";
import { today } from "@site/lib/student";

const FILTERS = ["All", "JEE Main", "JEE Advanced", "Boards"] as const;
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400_000);

export function NewsBoard() {
  const [now, setNow] = useState(NEWS_CHECKED); // replaced by the reader's date after load
  const [f, setF] = useState<(typeof FILTERS)[number]>("All");
  const [q, setQ] = useState("");
  useEffect(() => setNow(today()), []);
  const needle = q.trim().toLowerCase();
  const list = NEWS.filter((n) => (f === "All" || n.exam === f) && (!needle || [n.title, n.tag, ...n.points].join(" ").toLowerCase().includes(needle)));
  const upcoming = KEY_DATES.filter((k) => k.to >= now);
  const status = (n: (typeof NEWS)[number]) => !n.closes ? null : n.closes < now ? { t: "Closed", c: "bg-slate-500/10 text-slate-500" } : n.closes === now ? { t: "Closes today", c: "bg-rose-500/10 text-rose-600" } : { t: `Closes ${fmtDate(n.closes)}`, c: "bg-amber-500/10 text-amber-700 dark:text-amber-300" };
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map((x) => <button key={x} aria-pressed={f === x} onClick={() => setF(x)} className={cn("btn-ghost !py-1.5 text-sm", f === x && "!border-electric-500 !text-electric-500")}>{x}</button>)}
          <input className="input !w-auto min-w-[10rem] flex-1 !py-1.5" placeholder="Search updates" aria-label="Search updates" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {list.length === 0 && <p className="muted text-sm">No update matches this search.</p>}
        <div className="space-y-4">
          {list.map((n) => { const st = status(n); return (
            <article key={n.title} className="card card-pad">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold">{fmtDate(n.date)}</span><span className="chip bg-[var(--surface-2)]">{n.exam}</span><span className="chip bg-[var(--surface-2)]">{n.tag}</span>{st && <span className={cn("chip", st.c)}>{st.t}</span>}
                <span className={cn("ml-auto inline-flex items-center gap-1", n.source === "official" ? "text-emerald-600 dark:text-emerald-400" : "muted")}>{n.source === "official" ? <><BadgeCheck size={14} /> From the official site</> : <><Info size={14} /> Reported, please confirm</>}</span>
              </div>
              <h2 className="font-display text-lg font-bold">{n.title}</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{n.points.map((p) => <li key={p}>{p}</li>)}</ul>
              <div className="mt-3 flex flex-wrap gap-4 text-sm">{n.links.map((l) => <a key={l.url} className="link inline-flex items-center gap-1" href={l.url} target="_blank" rel="noreferrer">{l.label} <ExternalLink size={12} /></a>)}</div>
            </article>
          ); })}
        </div>
      </div>
      <aside className="order-first lg:order-none">
        <div className="card card-pad lg:sticky lg:top-20">
          <h2 className="h2 mb-3">Coming up</h2>
          <ol className="space-y-3 text-sm">
            {upcoming.map((k) => { const d = days(now, k.from); return (
              <li key={k.exam + k.what} className="flex items-start justify-between gap-3 border-b border-[var(--border)] pb-3 last:border-0 last:pb-0">
                <div><div className="font-semibold">{k.what}</div><div className="muted text-xs">{k.exam}</div><div className="text-xs">{k.when}{k.reported && " (reported)"}</div></div>
                <span className={cn("chip shrink-0", d <= 0 ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : d <= 14 ? "bg-amber-500/10 text-amber-700 dark:text-amber-300" : "bg-[var(--surface-2)]")}>{d <= 0 ? "Open now" : d === 1 ? "Tomorrow" : `${d} days`}</span>
              </li>
            ); })}
          </ol>
        </div>
      </aside>
    </div>
  );
}
