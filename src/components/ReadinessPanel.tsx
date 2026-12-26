import { ProgressBar, ProgressRing } from "@/components/ui";
import { gains, type Readiness } from "@/lib/readiness";

const NAME = { MAIN: "JEE Main", ADVANCED: "JEE Advanced" };
/** The readiness score with every part it is made of, so nothing about it is hidden. */
export function ReadinessPanel({ r, parts = true }: { r: Readiness; parts?: boolean }) {
  const top = gains(r)[0];
  return (
    <div>
      <div className="flex items-center gap-4">
        <ProgressRing value={r.score} size={parts ? 110 : 84} stroke={9} color={r.exam === "MAIN" ? "#2b8cff" : "#8b5cf6"} label={r.score} sub="of 100" />
        <div className="min-w-0"><h3 className="font-display font-semibold">{NAME[r.exam]} readiness</h3><p className="muted text-xs">{r.measured ? `${r.measured}% of the score has data behind it so far.` : "Study, practise or take a test to start this score."}</p>{top && r.measured > 0 && <p className="mt-1 text-xs">Most to gain: <strong>{top.label}</strong> (up to {top.missing} points)</p>}</div>
      </div>
      {parts && <ul className="mt-5 space-y-3">{r.parts.map((p) => <li key={p.key}><div className="mb-1 flex justify-between text-sm"><span className="font-semibold">{p.label} <span className="muted text-xs font-normal">counts for {p.weight}%</span></span><span>{p.value === null ? "No data yet" : `${p.value}%`}</span></div><ProgressBar value={p.value ?? 0} color={r.exam === "MAIN" ? "bg-electric-500" : "bg-violet-500"} /><p className="muted mt-1 text-xs">{p.basis}</p></li>)}</ul>}
    </div>
  );
}
