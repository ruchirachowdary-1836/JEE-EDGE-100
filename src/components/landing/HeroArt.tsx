import { CheckCircle2, Flame, Layers, Play, Timer } from "lucide-react";
import { ProgressBar, ProgressRing } from "@/components/ui";
import { SUBJECT_META } from "@/lib/utils";

function Atom({ className }: { className: string }) {
  return (
    <svg viewBox="-50 -50 100 100" className={className} aria-hidden>
      {[0, 60, 120].map((r) => <g key={r} transform={`rotate(${r})`}><ellipse rx="44" ry="16" fill="none" stroke="#4aa8ff" strokeOpacity="0.55" strokeWidth="1.2" /></g>)}
      <circle r="5" fill="#8b5cf6" />
      <g style={{ animation: "orbit 14s linear infinite" }}><circle cx="44" r="3" fill="#7cc4ff" /></g>
    </svg>
  );
}

function Geometry({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 120 110" className={className} fill="none" stroke="#a78bfa" strokeWidth="1.4" strokeOpacity="0.7" aria-hidden>
      <circle cx="60" cy="58" r="44" /><path d="M22 80 98 80 60 14Z" /><path d="M60 14V80" strokeDasharray="4 4" /><path d="M60 72h8v8" />
    </svg>
  );
}

/** A drawing of the student dashboard. The figures are an example and the caption says so. */
export function HeroArt() {
  return (
    <figure className="relative mx-auto w-full max-w-xl">
      <Atom className="breathe absolute -right-6 -top-14 h-28 w-28 sm:-right-12" />
      <Geometry className="breathe absolute -bottom-10 -left-8 h-24 w-24 sm:-left-14" />
      <div className="glass relative space-y-4 p-4 shadow-2xl shadow-electric-600/20 sm:p-6" aria-hidden>
        <div className="flex items-center justify-between">
          <div><div className="text-xs font-bold uppercase tracking-[0.18em] text-electric-600 dark:text-electric-300">Today</div><div className="font-display text-lg font-semibold">Continue: Rotational Motion</div></div>
          <span className="chip bg-orange-500/15 text-orange-700 dark:text-orange-300"><Flame size={13} /> streak</span>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {(["physics", "chemistry", "mathematics"] as const).map((s, i) => (
            <div key={s} className="flex flex-col items-center gap-2 rounded-xl border border-[var(--border)] p-3 text-xs font-semibold">
              <ProgressRing value={[72, 54, 63][i]} size={64} stroke={6} color={SUBJECT_META[s].color} label={<span className="text-sm">{[72, 54, 63][i]}%</span>} />{SUBJECT_META[s].name}
            </div>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] p-3"><Timer className="text-violet-500" size={22} /><div className="flex-1"><div className="font-display text-xl font-bold tabular-nums">24:12</div><div className="muted text-xs">Focus session</div></div><span className="grid h-8 w-8 place-items-center rounded-full bg-electric-500 text-white"><Play size={14} /></span></div>
          <div className="flex items-center gap-3 rounded-xl border border-[var(--border)] p-3"><Layers className="text-electric-500" size={22} /><div className="flex-1"><div className="mb-1 text-sm font-semibold">Flashcards</div><ProgressBar value={60} color="bg-violet-500" /></div></div>
        </div>
        <div className="flex items-center gap-2 text-sm"><CheckCircle2 size={16} className="text-emerald-500" /> Practise 20 questions on torque</div>
      </div>
      <figcaption className="muted mt-3 text-center text-xs">Example of the student dashboard. Yours shows your own activity.</figcaption>
    </figure>
  );
}
