"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarClock, Eye, Pause, Send } from "lucide-react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import { when, type SlotState } from "@/lib/timetable-plan";

type Row = { id: string; title: string; weekly: boolean; state: SlotState; opensAt: string; closesAt: string; minutes: number; questions: number; attempts: number };
const STATE: Record<SlotState, [string, string]> = {
  OPEN: ["Open now", "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"], SCHEDULED: ["Publishes on time", "bg-sky-500/15 text-sky-700 dark:text-sky-300"],
  HOLD: ["On hold", "bg-amber-500/15 text-amber-700 dark:text-amber-300"], CLOSED: ["Closed", "bg-slate-500/15 text-slate-600 dark:text-slate-300"],
};
function useAction() {
  const router = useRouter(), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const run = async (body: object) => { setBusy(true); setErr(""); try { await api("/api/admin/timetable", { body }); router.refresh(); return true; } catch (e) { setErr((e as Error).message); return false; } finally { setBusy(false); } };
  return { run, busy, err };
}

export function AllButtons() {
  const { run, busy, err } = useAction();
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className="btn-primary" disabled={busy} onClick={() => run({ action: "all-on-time" })}><CalendarClock size={15} /> Publish all on time</button>
      <button type="button" className="btn-ghost" disabled={busy} onClick={() => confirm("Hold every coming paper? Students will not see them until you publish.") && run({ action: "hold-all" })}><Pause size={15} /> Hold all</button>
      {err && <p role="alert" className="w-full text-sm text-rose-500">{err}</p>}
    </div>
  );
}

/** 2027-01-03T18:00 in India, whatever the clock of the admin's computer is set to */
const local = (iso: string) => new Date(Date.parse(iso) + 5.5 * 3600_000).toISOString().slice(0, 16);
const back = (v: string) => `${v}:00+05:30`;

export function PaperRow({ p }: { p: Row }) {
  const { run, busy, err } = useAction(), [edit, setEdit] = useState(false), [opens, setOpens] = useState(local(p.opensAt)), [closes, setCloses] = useState(local(p.closesAt));
  const [text, style] = STATE[p.state], small = "btn-ghost !px-3 !py-1.5 text-xs";
  return (
    <li className="p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="min-w-[13rem] flex-1">
          <div className="flex flex-wrap items-center gap-2 font-semibold">{p.title}<span className={cn("chip", style)}>{text}</span></div>
          <p className="muted text-xs">Opens {when(new Date(p.opensAt))}, closes {when(new Date(p.closesAt))}. {p.minutes} minutes{p.questions ? `, ${p.questions} questions` : ""}{p.attempts ? `, ${p.attempts} ${p.attempts === 1 ? "attempt" : "attempts"}` : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/papers/${p.id}`} className={small}><Eye size={13} /> View paper</Link>
          {(p.state === "SCHEDULED" || p.state === "HOLD") && <button type="button" className={small} disabled={busy} onClick={() => confirm(`Publish “${p.title}” to students now?`) && run({ action: "publish-now", id: p.id })}><Send size={13} /> Publish now</button>}
          {p.state === "HOLD" && <button type="button" className={small} disabled={busy} onClick={() => run({ action: "on-time", id: p.id })}><CalendarClock size={13} /> Publish on time</button>}
          {(p.state === "SCHEDULED" || p.state === "OPEN") && <button type="button" className={small} disabled={busy} onClick={() => run({ action: "hold", id: p.id })}><Pause size={13} /> Hold</button>}
          <button type="button" className={small} onClick={() => setEdit(!edit)} aria-expanded={edit}>Change time</button>
        </div>
      </div>
      {edit && <form className="mt-3 flex flex-wrap items-end gap-3" onSubmit={async (e) => { e.preventDefault(); if (await run({ action: "time", id: p.id, opensAt: back(opens), closesAt: back(closes) })) setEdit(false); }}>
        <label className="text-xs font-semibold">Opens<input type="datetime-local" required className="input mt-1" value={opens} onChange={(e) => setOpens(e.target.value)} /></label>
        <label className="text-xs font-semibold">Closes<input type="datetime-local" required className="input mt-1" value={closes} onChange={(e) => setCloses(e.target.value)} /></label>
        <button className="btn-primary" disabled={busy}>Save time</button><span className="muted text-xs">Indian time</span>
      </form>}
      {err && <p role="alert" className="mt-2 text-sm text-rose-500">{err}</p>}
    </li>
  );
}
