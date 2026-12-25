"use client";

import { useMemo, useState } from "react";
import { area, FUNCTION_NAMES, parseFunction, roots, slope, type Fn } from "@/lib/expression";
import { cn } from "@/lib/utils";
import { Frame, H, Label, W } from "./svg";

const TRY = ["x^2 - 4", "sin(x)", "|x - 1| + |x + 2|", "x^3 - 3x", "1/(x - 1)", "x e^(-x)"];
const read = (t: string): { f?: Fn; error?: string } => { try { return { f: parseFunction(t) }; } catch (e) { return { error: (e as Error).message }; } };
const short = (n: number) => String(Number(n.toFixed(3)));

export function Plotter() {
  const [first, setFirst] = useState("x^3 - 3x"), [second, setSecond] = useState("");
  const [span, setSpan] = useState(5), [tangent, setTangent] = useState(false), [shade, setShade] = useState(false);
  const [at, setAt] = useState(1.5), [from, setFrom] = useState(0), [to, setTo] = useState(1);
  const one = useMemo(() => read(first), [first]), two = useMemo(() => (second.trim() ? read(second) : {}), [second]) as ReturnType<typeof read>;
  const S = W / (2 * span), X = (x: number) => W / 2 + x * S, Y = (y: number) => H / 2 - y * S, tall = H / 2 / S;
  const curve = (f: Fn) => {
    let d = "", pen = false, last = NaN;
    for (let i = 0; i <= 900; i++) { const x = -span + (i / 900) * 2 * span, y = f(x), jump = Math.abs(y - last) > 2 * tall && y * last < 0; if (!Number.isFinite(y) || Math.abs(y) > tall * 4 || jump) { pen = false; last = y; continue; } d += `${pen ? "L" : "M"}${X(x).toFixed(1)},${Y(y).toFixed(1)}`; pen = true; last = y; }
    return d;
  };
  const f = one.f, zero = useMemo(() => (f ? roots(f, -span, span) : []), [f, span]), m = f ? slope(f)(at) : NaN, y0 = f ? f(at) : NaN, total = f && shade ? area(f, from, to) : null;
  const meet = useMemo(() => (f && two.f ? roots((x) => f(x) - two.f!(x), -span, span) : []), [f, two.f, span]);
  const strip = f && shade && total !== null ? `M${X(from)},${Y(0)} ${Array.from({ length: 121 }, (_, i) => { const x = from + ((to - from) * i) / 120; return `L${X(x).toFixed(1)},${Y(Math.max(-tall * 2, Math.min(tall * 2, f(x)))).toFixed(1)}`; }).join(" ")} L${X(to)},${Y(0)} Z` : "";
  const range = (label: string, v: number, set: (n: number) => void) => <label className="block text-xs font-semibold"><span className="muted">{label}</span> {v}<input type="range" min={-span} max={span} step={0.1} value={v} onChange={(e) => set(Number(e.target.value))} className="mt-1 w-full accent-electric-500" /></label>;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="fx">First function, y =</label><input id="fx" className="input font-mono" value={first} maxLength={120} spellCheck={false} autoCapitalize="off" onChange={(e) => setFirst(e.target.value)} />{one.error && <p role="alert" className="mt-1 text-xs text-rose-500">{one.error}</p>}</div>
        <div><label className="label" htmlFor="gx">Second function (optional)</label><input id="gx" className="input font-mono" value={second} maxLength={120} spellCheck={false} autoCapitalize="off" onChange={(e) => setSecond(e.target.value)} />{two.error && <p role="alert" className="mt-1 text-xs text-rose-500">{two.error}</p>}</div>
      </div>
      <div className="flex flex-wrap gap-2">{TRY.map((t) => <button key={t} type="button" className="btn-ghost !py-1 font-mono text-xs" onClick={() => setFirst(t)}>{t}</button>)}</div>
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/40 p-2">
        <Frame label={`Graph of ${first}${second ? ` and ${second}` : ""}`}>
          {Array.from({ length: 2 * span + 1 }, (_, i) => i - span).map((n) => <g key={n}><line x1={X(n)} y1={0} x2={X(n)} y2={H} className="stroke-slate-400" strokeOpacity={n ? 0.18 : 1} />{n !== 0 && (span <= 6 || n % 2 === 0) && <Label x={X(n)} y={H / 2 + 14} anchor="middle" size={10} color="var(--muted)">{n}</Label>}</g>)}
          {Array.from({ length: 2 * Math.floor(tall) + 1 }, (_, i) => i - Math.floor(tall)).map((n) => <g key={n}><line x1={0} y1={Y(n)} x2={W} y2={Y(n)} className="stroke-slate-400" strokeOpacity={n ? 0.18 : 1} />{n !== 0 && <Label x={W / 2 + 5} y={Y(n) + 3} size={10} color="var(--muted)">{n}</Label>}</g>)}
          {strip && <path d={strip} fill="#10b981" fillOpacity={0.25} />}
          {two.f && <path d={curve(two.f)} fill="none" stroke="#f59e0b" strokeWidth={2.5} />}
          {f && <path d={curve(f)} fill="none" stroke="#2b8cff" strokeWidth={3} />}
          {f && zero.length <= 12 && zero.map((x) => <circle key={x} cx={X(x)} cy={Y(0)} r={4.5} fill="#8b5cf6" />)}
          {f && meet.length <= 12 && meet.map((x) => <circle key={x} cx={X(x)} cy={Y(f(x))} r={5} fill="none" stroke="#f43f5e" strokeWidth={2.5} />)}
          {tangent && Number.isFinite(m) && Number.isFinite(y0) && <><line x1={X(-span)} y1={Y(y0 + m * (-span - at))} x2={X(span)} y2={Y(y0 + m * (span - at))} stroke="#f43f5e" strokeWidth={2} strokeDasharray="6 4" /><circle cx={X(at)} cy={Y(y0)} r={6} fill="#f43f5e" stroke="white" strokeWidth={2} /></>}
        </Frame>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={tangent} className={cn("btn-ghost", tangent && "!border-electric-500 !text-electric-500")} onClick={() => setTangent(!tangent)}>Tangent and slope</button>
        <button type="button" aria-pressed={shade} className={cn("btn-ghost", shade && "!border-electric-500 !text-electric-500")} onClick={() => setShade(!shade)}>Definite integral</button>
        <label className="btn-ghost">Show <select className="bg-transparent outline-none" value={span} onChange={(e) => setSpan(Number(e.target.value))}>{[3, 5, 8, 12].map((n) => <option key={n} value={n}>−{n} to {n}</option>)}</select></label>
      </div>
      {(tangent || shade) && <div className="grid gap-3 sm:grid-cols-3">{tangent && range("Point x =", at, setAt)}{shade && <>{range("From", from, setFrom)}{range("To", to, setTo)}</>}</div>}
      <dl className="space-y-1 text-sm" aria-live="polite">
        {f && <div><dt className="muted inline">Crosses the x-axis at </dt><dd className="inline font-semibold">{zero.length === 0 ? "no point found in view" : zero.length > 12 ? "many points" : zero.map(short).join(", ")}</dd></div>}
        {meet.length > 0 && meet.length <= 12 && <div><dt className="muted inline">The two graphs meet at x = </dt><dd className="inline font-semibold">{meet.map(short).join(", ")}</dd></div>}
        {tangent && f && <div><dt className="muted inline">Slope at x = {at}: </dt><dd className="inline font-semibold">{Number.isFinite(m) && Number.isFinite(y0) ? short(m) : "not defined"}</dd></div>}
        {shade && f && <div><dt className="muted inline">Integral from {from} to {to}: </dt><dd className="inline font-semibold">{total === null ? "cannot be found, because the function is not defined or shoots off in between" : short(total)}</dd></div>}
      </dl>
      <p className="muted text-xs">You can use {FUNCTION_NAMES.join(", ")}, pi and e. Angles are in radians. Answers are worked out numerically, so points where a graph only touches the axis may be missed.</p>
    </div>
  );
}
