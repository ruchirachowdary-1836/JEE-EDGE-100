"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarClock, Circle, Loader2 } from "lucide-react";
import { Check } from "@/components/motion";
import { ProgressBar } from "@/components/ui";
import { api } from "@/lib/client";
import type { DailyView } from "@/lib/daily-server";
import { cn } from "@/lib/utils";

/** Today's tasks, built from the student's own work. Most tick themselves off as the work is saved. */
export function ActionPlan({ initial, days }: { initial: DailyView[]; days: { value: string; label: string }[] }) {
  const [list, setList] = useState(initial), [busy, setBusy] = useState(""), [moving, setMoving] = useState(""), [msg, setMsg] = useState("");
  const send = async (id: string, body: object, after: () => void) => { setBusy(id); setMsg(""); try { await api("/api/daily", { method: "PATCH", body: { id, ...body } }); after(); } catch (e) { setMsg((e as Error).message); } finally { setBusy(""); } };
  const done = list.filter((t) => t.done).length;
  if (!list.length) return <p className="muted text-sm">Nothing is planned for today. {msg}</p>;
  return (
    <>
      <ProgressBar value={Math.round((done / list.length) * 100)} label={`${done} of ${list.length} done`} className="mb-4" />
      <ul className="space-y-2">{list.map((t) => (
        <li key={t.id} className="rounded-xl border border-[var(--border)] p-3">
          <div className="flex items-start gap-3">
            <button role="checkbox" aria-checked={t.done} aria-label={`Mark "${t.title}" as done`} disabled={busy === t.id || (t.done && !t.byHand)} onClick={() => send(t.id, { done: !t.done }, () => setList((l) => l.map((x) => (x.id === t.id ? { ...x, done: !t.done, byHand: !t.done } : x))))} className="-m-2 shrink-0 p-2">{busy === t.id ? <Loader2 size={18} className="animate-spin" /> : t.done ? <Check size={18} className="text-emerald-500" /> : <Circle size={18} className="muted" />}</button>
            <Link href={t.href} className="min-w-0 flex-1 text-sm"><span className={cn("block font-semibold", t.done && "muted line-through")}>{t.title}</span><span className="muted block text-xs">{t.detail}{t.goal > 1 && !t.done ? ` ${Math.min(t.value, t.goal)} of ${t.goal} so far.` : ""} About {t.minutes} min.</span></Link>
            {!t.done && t.kind !== "TEST" && <button className="btn-ghost shrink-0 !px-2 !py-1.5 text-xs" aria-expanded={moving === t.id} aria-label={`Move "${t.title}" to another day`} onClick={() => setMoving(moving === t.id ? "" : t.id)}><CalendarClock size={14} /> Move</button>}
          </div>
          {moving === t.id && <div className="mt-2 flex flex-wrap gap-2 pl-8">{days.map((d) => <button key={d.value} className="btn-ghost !px-2.5 !py-1 text-xs" disabled={!!busy} onClick={() => send(t.id, { moveTo: d.value }, () => { setList((l) => l.filter((x) => x.id !== t.id)); setMoving(""); setMsg(`Moved to ${d.label}.`); })}>{d.label}</button>)}</div>}
        </li>
      ))}</ul>
      {msg && <p className="mt-2 text-xs" role="status">{msg}</p>}
    </>
  );
}
