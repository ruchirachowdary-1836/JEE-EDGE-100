"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn, SUBJECT_META } from "@/lib/utils";
import { load } from "@site/lib/progress";

type Ch = { slug: string; name: string; subject: string; weight: number; qids: string[]; topics: string[] };
type Row = Ch & { acc: number | null; tries: number; studied: number; priority: number; quad: string };

const QUADS = {
  fix: { label: "Fix first", hint: "High weightage, low accuracy", cls: "border-rose-500/50 bg-rose-500/5" },
  maintain: { label: "Maintain", hint: "High weightage, high accuracy", cls: "border-emerald-500/50 bg-emerald-500/5" },
  later: { label: "Fix later", hint: "Lower weightage, low accuracy", cls: "border-amber-500/50 bg-amber-500/5" },
  safe: { label: "Safe", hint: "Lower weightage, high accuracy", cls: "border-sky-500/50 bg-sky-500/5" },
};

export function PriorityMatrix({ chapters }: { chapters: Ch[] }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [subject, setSubject] = useState("");
  useEffect(() => {
    const p = load();
    const maxW = Math.max(...chapters.map((c) => c.weight));
    const medW = [...chapters.map((c) => c.weight)].sort((a, b) => a - b)[Math.floor(chapters.length / 2)];
    setRows(chapters.map((c) => {
      const att = c.qids.flatMap((id) => p.attempts[id] ?? []);
      const acc = att.length ? Math.round((att.filter((a) => a.ok).length / att.length) * 100) : null;
      const studied = c.topics.length ? Math.round((c.topics.filter((t) => p.studied[t]).length / c.topics.length) * 100) : 0;
      // unknown accuracy is treated as 50%; unstudied chapters get a small bump
      const weakness = 1 - (acc ?? 50) / 100;
      const priority = Math.round((c.weight / maxW) * (0.75 * weakness + 0.25 * (1 - studied / 100)) * 100);
      const high = c.weight >= medW;
      const good = (acc ?? 0) >= 70;
      const quad = high ? (good ? "maintain" : "fix") : good ? "safe" : "later";
      return { ...c, acc, tries: att.length, studied, priority, quad };
    }).sort((a, b) => b.priority - a.priority));
  }, [chapters]);
  if (!rows) return null;
  const shown = rows.filter((r) => !subject || r.subject === subject);
  const tried = rows.filter((r) => r.tries > 0).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {["", "physics", "chemistry", "mathematics"].map((s) => <button key={s} onClick={() => setSubject(s)} className={cn("btn-ghost !py-1.5 text-sm", subject === s && "!border-electric-500 !text-electric-500")}>{s ? SUBJECT_META[s].name : "All subjects"}</button>)}
        <span className="muted ml-auto text-xs">Accuracy data for {tried} of {rows.length} chapters. Practise more to sharpen the matrix.</span>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {(["fix", "maintain", "later", "safe"] as const).map((k) => {
          const list = shown.filter((r) => r.quad === k);
          return (
            <div key={k} className={cn("rounded-2xl border p-4", QUADS[k].cls)}>
              <div className="flex items-baseline gap-2"><div className="font-display font-bold">{QUADS[k].label}</div><div className="muted text-xs">{QUADS[k].hint}</div><div className="muted ml-auto text-xs">{list.length}</div></div>
              <div className="mt-2 flex max-h-40 flex-wrap gap-1 overflow-y-auto">
                {list.map((r) => <Link key={r.slug} href={`/chapter/${r.slug}`} className="chip border border-[var(--border)] bg-[var(--surface)] hover:border-electric-400" style={{ color: SUBJECT_META[r.subject].color }}>{r.name}{r.acc !== null ? ` · ${r.acc}%` : ""}</Link>)}
                {!list.length && <span className="muted text-xs">None</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="muted border-b border-[var(--border)] text-left text-xs uppercase"><th className="p-3">#</th><th className="p-3">Chapter</th><th className="p-3">Weightage</th><th className="p-3">Your accuracy</th><th className="p-3">Topics studied</th><th className="p-3">Priority</th><th className="p-3" /></tr></thead>
          <tbody>
            {shown.slice(0, 25).map((r, k) => (
              <tr key={r.slug} className="border-b border-[var(--border)] last:border-0">
                <td className="p-3 font-bold">{k + 1}</td>
                <td className="p-3"><span className="font-semibold">{r.name}</span><div className="text-xs" style={{ color: SUBJECT_META[r.subject].color }}>{SUBJECT_META[r.subject].name}</div></td>
                <td className="p-3">{"●".repeat(Math.max(1, Math.min(5, Math.round(r.weight))))}</td>
                <td className="p-3">{r.acc === null ? <span className="muted">not tried</span> : `${r.acc}% (${r.tries})`}</td>
                <td className="p-3">{r.studied}%</td>
                <td className="p-3"><div className="h-2 w-24 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full bg-rose-500" style={{ width: `${r.priority}%` }} /></div></td>
                <td className="p-3"><Link href={`/chapter/${r.slug}`} className="link text-xs">Study</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
