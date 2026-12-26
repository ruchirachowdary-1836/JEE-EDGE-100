"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Crosshair } from "lucide-react";
import { SUBJECT_META } from "@/lib/utils";
import { load, type TestRec } from "@site/lib/progress";
import { useStudent, saveStudent } from "@site/lib/student";

const SUBJ = ["physics", "chemistry", "mathematics"] as const;
const PRESETS = [
  { label: "AIR 100 zone", score: 285, split: [96, 96, 93] },
  { label: "AIR 1000 zone", score: 265, split: [90, 90, 85] },
  { label: "99 percentile zone", score: 200, split: [70, 70, 60] },
];

export function TargetTracker() {
  const s = useStudent();
  const [tests, setTests] = useState<TestRec[]>([]);
  useEffect(() => setTests(load().tests), []);
  if (!s) return null;
  const tg = s.target;
  const full = tests.filter((t) => t.max >= 240); // full-length papers only
  const norm = (t: TestRec) => Math.round((t.score / t.max) * 300);
  const last3 = full.slice(-3);
  const subjAvg = (k: string) => {
    const xs = last3.map((t) => t.perSubject[k]).filter(Boolean).map((p) => (p.score / p.max) * 100);
    return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null;
  };
  const best = full.length ? Math.max(...full.map(norm)) : null;
  const latest = full.length ? norm(full[full.length - 1]) : null;
  const set = (patch: Partial<typeof tg>) => saveStudent({ target: { ...tg, ...patch } });

  // simple SVG line chart, 0–300
  const W = 640, H = 220, P = 30;
  const pts = full.map((t, k) => [P + (full.length === 1 ? (W - 2 * P) / 2 : (k * (W - 2 * P)) / (full.length - 1)), H - P - (Math.max(0, norm(t)) / 300) * (H - 2 * P)] as const);
  const ty = H - P - (tg.score / 300) * (H - 2 * P);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="card card-pad">
          <div className="mb-2 flex flex-wrap items-baseline gap-4">
            <div><div className="muted text-xs">Target</div><div className="font-display text-3xl font-bold">{tg.score}<span className="muted text-base">/300</span></div></div>
            <div><div className="muted text-xs">Latest full mock</div><div className="font-display text-3xl font-bold">{latest ?? "—"}</div></div>
            <div><div className="muted text-xs">Best</div><div className="font-display text-3xl font-bold">{best ?? "—"}</div></div>
            <div><div className="muted text-xs">Gap to target</div><div className="font-display text-3xl font-bold" style={{ color: latest !== null && latest >= tg.score ? "#10b981" : "#f43f5e" }}>{latest === null ? "—" : latest >= tg.score ? "On target" : `−${tg.score - latest}`}</div></div>
          </div>
          {full.length === 0 ? (
            <p className="muted mt-4 text-sm">No full-length mock yet. Take a <Link href="/pyq" className="link">year-wise paper</Link> or a 60+ question custom test — every score is plotted here against your target.</p>
          ) : (
            <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label="Mock scores against target">
              {[0, 100, 200, 300].map((v) => { const y = H - P - (v / 300) * (H - 2 * P); return <g key={v}><line x1={P} x2={W - P} y1={y} y2={y} stroke="var(--border)" /><text x={4} y={y + 4} fontSize="10" fill="var(--muted)">{v}</text></g>; })}
              <line x1={P} x2={W - P} y1={ty} y2={ty} stroke="#a855f7" strokeDasharray="6 4" strokeWidth={2} />
              <text x={W - P} y={ty - 6} textAnchor="end" fontSize="11" fill="#a855f7">target {tg.score}</text>
              <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#b83a55" strokeWidth={2.5} />
              {pts.map((p, k) => <circle key={k} cx={p[0]} cy={p[1]} r={4} fill="#b83a55"><title>{full[k].title}: {norm(full[k])}/300</title></circle>)}
            </svg>
          )}
        </div>
        <div className="card card-pad space-y-3">
          <div className="h2 flex items-center gap-2"><Crosshair size={18} className="text-electric-500" /> Set your target</div>
          <div className="flex flex-wrap gap-1">{PRESETS.map((p) => <button key={p.label} className="btn-ghost !px-2.5 !py-1 text-xs" onClick={() => set({ score: p.score, physics: p.split[0], chemistry: p.split[1], mathematics: p.split[2] })}>{p.label}</button>)}</div>
          <label className="block text-sm font-semibold">Total score: {tg.score}/300
            <input type="range" min={100} max={300} step={5} value={tg.score} onChange={(e) => set({ score: Number(e.target.value) })} className="mt-2 w-full accent-electric-500" />
          </label>
          {SUBJ.map((k) => (
            <label key={k} className="block text-sm font-semibold" style={{ color: SUBJECT_META[k].color }}>{SUBJECT_META[k].name}: {tg[k]}/100
              <input type="range" min={30} max={100} value={tg[k]} onChange={(e) => set({ [k]: Number(e.target.value) } as Partial<typeof tg>)} className="mt-2 w-full accent-electric-500" />
            </label>
          ))}
          <p className="muted text-xs">Presets are rough score bands from recent JEE Main sessions; actual rank cut-offs move with each year&apos;s difficulty and normalisation. Use them as direction, not prediction.</p>
        </div>
      </div>
      <div className="card card-pad">
        <div className="h2 mb-3">Subject gap (average of your last {last3.length || 3} full mocks)</div>
        <div className="grid gap-4 sm:grid-cols-3">
          {SUBJ.map((k) => {
            const a = subjAvg(k);
            const gap = a === null ? null : tg[k] - a;
            return (
              <div key={k} className="rounded-xl border border-[var(--border)] p-4">
                <div className="font-semibold" style={{ color: SUBJECT_META[k].color }}>{SUBJECT_META[k].name}</div>
                <div className="mt-1 text-sm">You: <b>{a ?? "—"}</b> · Target: <b>{tg[k]}</b></div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]"><div className="h-full" style={{ width: `${a ?? 0}%`, background: SUBJECT_META[k].color }} /></div>
                <div className="muted mt-2 text-xs">{gap === null ? "No data yet." : gap <= 0 ? "At or above target — maintain with revision." : `${gap} marks short ≈ ${Math.ceil(gap / 5)} more correct (and no extra wrong) answers.`}</div>
              </div>
            );
          })}
        </div>
        <p className="muted mt-3 text-sm">Next step: open the <Link href="/priority" className="link">Priority Matrix</Link> to see which chapters close the gap fastest.</p>
      </div>
    </div>
  );
}
