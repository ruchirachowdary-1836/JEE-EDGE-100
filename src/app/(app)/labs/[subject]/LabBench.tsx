"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Player } from "@/components/studio/Player";
import { Plotter } from "@/components/studio/Plotter";
import { Inline, Rich } from "@/components/Rich";
import { Card } from "@/components/ui";
import { cn } from "@/lib/utils";

type Item = { key: string; title: string; intro: string; steps: { title: string; body: string }[]; math: string; jee: string; topic: string | null };

export function LabBench({ areas, plotter, start }: { areas: { name: string; items: Item[] }[]; plotter: boolean; start?: string }) {
  const all = areas.flatMap((a) => a.items), first = all.find((i) => i.key === start)?.key ?? (plotter ? "plotter" : all[0]?.key);
  const [open, setOpen] = useState(first), bench = useRef<HTMLDivElement>(null), item = all.find((i) => i.key === open);
  const pick = (key: string) => {
    setOpen(key);
    window.history.replaceState(null, "", `?open=${key}`);
    if (window.innerWidth < 1024) bench.current?.scrollIntoView({ block: "start" });
  };
  const choice = (key: string, title: string) => <li key={key}><button type="button" aria-pressed={open === key} onClick={() => pick(key)} className={cn("w-full rounded-xl px-3 py-2 text-left text-sm font-medium transition active:scale-[0.98]", open === key ? "bg-electric-500/15 text-electric-700 dark:text-electric-300" : "muted hover:bg-[var(--surface-2)] hover:text-[var(--text)]")}>{title}</button></li>;
  return (
    <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      <nav aria-label="Experiments" className="space-y-4">
        {plotter && <div><h2 className="mb-1 px-3 text-xs font-semibold">Graphs</h2><ul>{choice("plotter", "Function plotter")}</ul></div>}
        {areas.map((a) => <div key={a.name}><h2 className="mb-1 px-3 text-xs font-semibold">{a.name}</h2><ul className="grid grid-cols-2 lg:grid-cols-1">{a.items.map((i) => choice(i.key, i.title))}</ul></div>)}
      </nav>
      <div ref={bench} className="min-w-0 scroll-mt-20 space-y-4">
        {open === "plotter" && plotter ? <Card><h2 className="h2 mb-3">Function plotter</h2><Plotter /></Card> : item ? (
          <>
            <Card key={item.key}><h2 className="h2">{item.title}</h2><p className="muted mb-4 mt-1 text-sm"><Inline text={item.intro} /></p><Player simKey={item.key} steps={item.steps} /></Card>
            <div className="grid gap-4 xl:grid-cols-2">
              <Card><h3 className="mb-2 font-semibold">Equations</h3><Rich text={item.math} /></Card>
              <Card><h3 className="mb-2 font-semibold">In JEE</h3><Rich text={item.jee} /></Card>
            </div>
            <div className="flex flex-wrap gap-2"><Link className="btn-primary" href={`/studio/${item.key}`}>Open the full lesson</Link>{item.topic && <><Link className="btn-ghost" href={`/topic/${item.topic}`}>Read the notes</Link><Link className="btn-ghost" href={`/gym/${item.topic}`}>Practise questions</Link></>}</div>
          </>
        ) : <Card>No experiments are published yet.</Card>}
      </div>
    </div>
  );
}
