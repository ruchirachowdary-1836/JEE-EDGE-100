"use client";

import { Arrow, Frame, H, Label, path, Readout, W } from "./svg";
import type { SimDef } from "./types";

// ───────────── Limits ─────────────
export const LIMITS: { name: string; f: (x: number) => number; a: number; left: number; right: number; at: string }[] = [
  { name: "sin x / x at 0", f: (x) => Math.sin(x) / x, a: 0, left: 1, right: 1, at: "not defined" },
  { name: "(x² − 1)/(x − 1) at 1", f: (x) => x + 1, a: 1, left: 2, right: 2, at: "not defined" },
  { name: "|x| / x at 0", f: (x) => Math.abs(x) / x, a: 0, left: -1, right: 1, at: "not defined" },
  { name: "(1 + x)^(1/x) at 0", f: (x) => (1 + x > 0 ? (1 + x) ** (1 / x) : NaN), a: 0, left: Math.E, right: Math.E, at: "not defined" },
];
/** Two points closing in on x = a, from the two sides. */
export function approach(k: number, gap: number) { const L = LIMITS[k]; return { left: L.f(L.a - gap), right: L.f(L.a + gap), exists: Math.abs(L.left - L.right) < 1e-9 }; }

const limits: SimDef = {
  key: "limits",
  params: [{ key: "fn", label: "Function", min: 0, max: LIMITS.length - 1, step: 1, default: 0, options: LIMITS.map((l) => l.name) }, { key: "start", label: "Start at a distance of", min: 0.4, max: 0.9, step: 0.1, default: 0.9 }],
  duration: () => 8,
  stepState: (s) => ({ t: [1, 7.5, 7.5, 7.5][s], params: { fn: [0, 0, 1, 2][s] } }),
  render: ({ t, params: p }) => {
    const k = Math.round(p.fn), L = LIMITS[k], gap = Math.max(0.001, p.start * Math.exp(-t * 0.85)), v = approach(k, gap);
    const X = (x: number) => 230 + (x - L.a) * 95, Y = (y: number) => 215 - y * 55, curve = (from: number, to: number) => path(Array.from({ length: 61 }, (_, i) => { const x = L.a + from + ((to - from) * i) / 60; return [x, L.f(x)] as const; }).filter(([, y]) => Number.isFinite(y) && Math.abs(y) < 3.8).map(([x, y]) => [X(x), Y(y)]));
    return (
      <Frame label={`Values of ${L.name} from both sides`}>
        <line x1={20} x2={440} y1={Y(0)} y2={Y(0)} className="stroke-slate-400" /><line x1={X(0)} x2={X(0)} y1={14} y2={346} className="stroke-slate-400" />
        <path d={curve(-2, -0.002)} fill="none" stroke="#2b8cff" strokeWidth={2.5} /><path d={curve(0.002, 2)} fill="none" stroke="#2b8cff" strokeWidth={2.5} />
        {L.left === L.right ? <circle cx={X(L.a)} cy={Y(L.left)} r={5} className="fill-[var(--surface)]" stroke="#2b8cff" strokeWidth={2} /> : [L.left, L.right].map((y) => <circle key={y} cx={X(L.a)} cy={Y(y)} r={5} className="fill-[var(--surface)]" stroke="#2b8cff" strokeWidth={2} />)}
        {([[-gap, v.left, "#8b5cf6"], [gap, v.right, "#f59e0b"]] as const).map(([d, y, c]) => <g key={c}><line x1={X(L.a + d)} x2={X(L.a + d)} y1={Y(0)} y2={Y(y)} stroke={c} strokeDasharray="4 4" /><circle cx={X(L.a + d)} cy={Y(y)} r={6} fill={c} /></g>)}
        <Readout x={460} y={20} rows={[["Distance", gap.toFixed(3)], ["From the left", v.left.toFixed(4)], ["From the right", v.right.toFixed(4)], ["At the point", L.at], ["Limit", v.exists ? L.left.toFixed(3) : "does not exist"]]} />
      </Frame>
    );
  },
};

// ───────────── Probability ─────────────
/** A fixed list of dice throws, so every run of the lab shows the same experiment. */
export function throws(n: number, dice: number) {
  let s = 20270417;
  const roll = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return 1 + Math.floor((s / 2 ** 32) * 6); };
  return Array.from({ length: n }, () => Array.from({ length: dice }, roll).reduce((a, b) => a + b, 0));
}
export const chance = (sum: number, dice: number) => (dice === 1 ? (sum >= 1 && sum <= 6 ? 1 / 6 : 0) : sum >= 2 && sum <= 12 ? (6 - Math.abs(sum - 7)) / 36 : 0);

const probability: SimDef = {
  key: "probability",
  params: [{ key: "dice", label: "Dice", min: 1, max: 2, step: 1, default: 2 }, { key: "rate", label: "Throws each second", min: 5, max: 200, step: 5, default: 40 }],
  duration: () => 12,
  stepState: (s) => ({ t: [0.5, 3, 12, 12][s], params: { dice: [1, 1, 1, 2][s], rate: [20, 20, 200, 200][s] } }),
  render: ({ t, params: p }) => {
    const dice = Math.round(p.dice), n = Math.max(1, Math.round(Math.min(t, 12) * p.rate)), got = throws(n, dice), sums = dice === 1 ? [1, 2, 3, 4, 5, 6] : [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const top = dice === 1 ? 0.4 : 0.3, w = 410 / sums.length, Y = (v: number) => 310 - (Math.min(v, top) / top) * 260, share = (s: number) => got.filter((g) => g === s).length / n, worst = Math.max(...sums.map((s) => Math.abs(share(s) - chance(s, dice))));
    return (
      <Frame label={`Shares of ${n} throws of ${dice === 1 ? "one die" : "two dice"}`}>
        <line x1={25} x2={440} y1={310} y2={310} className="stroke-slate-400" />
        {sums.map((s, i) => <g key={s}><rect x={28 + i * w} y={Y(share(s))} width={w - 6} height={310 - Y(share(s))} rx={3} fill="#2b8cff" opacity={0.75} /><line x1={26 + i * w} x2={24 + (i + 1) * w} y1={Y(chance(s, dice))} y2={Y(chance(s, dice))} stroke="#f59e0b" strokeWidth={3} /><Label x={28 + i * w + (w - 6) / 2} y={328} anchor="middle">{s}</Label></g>)}
        <Label x={25} y={350} size={11} color="var(--muted)">Blue: share of throws so far. Orange line: the probability.</Label>
        <Readout x={460} y={20} rows={[["Throws", String(n)], ["Largest gap", `${(worst * 100).toFixed(1)}%`], [dice === 1 ? "P(each face)" : "P(sum 7)", dice === 1 ? "1/6" : "6/36"]]} />
      </Frame>
    );
  },
};

// ───────────── Substitution at carbon ─────────────
/** How far the reaction has gone (0 to 1) and where each group sits. Lengths are in units of a normal bond. */
export function substitution(kind: number, s: number) {
  if (kind === 0) return { inBond: 2.6 - 1.6 * s, outBond: 1 + 1.6 * s, lean: 1 - 2 * s, energy: Math.sin(Math.PI * s) ** 2 - 0.3 * s };
  const leave = Math.min(1, s / 0.45), join = Math.max(0, (s - 0.55) / 0.45);
  return { inBond: 2.6 - 1.6 * join, outBond: 1 + 1.6 * leave, lean: leave < 1 ? 1 - leave : -join, energy: s < 0.5 ? Math.sin(Math.PI * s * 1.7) ** 2 * (s < 0.3 ? 1 : 0.55) + (s >= 0.3 ? 0.35 * Math.min(1, (s - 0.3) / 0.2) : 0) : 0.35 + 0.35 * Math.sin((Math.PI * (s - 0.5)) / 0.5) ** 2 - 1.3 * (s - 0.5) };
}

const mechanism: SimDef = {
  key: "mechanism",
  params: [{ key: "kind", label: "Mechanism", min: 0, max: 1, step: 1, default: 0, options: ["SN2: one step", "SN1: two steps"] }],
  duration: () => 6,
  stepState: (s) => ({ t: [0, 3, 6, 3][s], params: { kind: [0, 0, 0, 1][s] } }),
  render: ({ t, params: p }) => {
    const kind = Math.round(p.kind), s = Math.max(0, Math.min(1, t / 6)), g = substitution(kind, s), cx = 270, cy = 130, B = 58;
    const nu = cx - g.inBond * B, br = cx + g.outBond * B, ball = (x: number, y: number, n: string, c: string, r = 17) => <g key={n + x}><circle cx={x} cy={y} r={r} fill={c} /><Label x={x} y={y + 4} anchor="middle" size={12} color="#fff">{n}</Label></g>;
    const arms: [number, number][] = [[-g.lean * 26, -50], [-g.lean * 34, 44], [-g.lean * 14, 52]], E = (x: number) => substitution(kind, x).energy, stage = kind === 0 ? (s < 0.05 ? "Start" : s < 0.42 ? "Attack from behind" : s < 0.58 ? "Transition state" : s < 0.95 ? "Shape turns over" : "Product") : s < 0.05 ? "Start" : s < 0.42 ? "Bond breaks (slow)" : s < 0.58 ? "Flat carbocation" : s < 0.95 ? "Joins (fast)" : "Product";
    return (
      <Frame label={`${kind === 0 ? "SN2" : "SN1"} substitution: ${stage}`}>
        {arms.map(([x, y], i) => <line key={i} x1={cx} y1={cy} x2={cx + x} y2={cy + y} stroke="#94a3b8" strokeWidth={4} strokeDasharray={i === 2 ? "4 3" : undefined} />)}
        <line x1={nu} x2={cx} y1={cy} y2={cy} stroke="#10b981" strokeWidth={g.inBond < 1.05 ? 5 : 2} strokeDasharray={g.inBond < 1.05 ? undefined : "5 5"} opacity={g.inBond > 2.5 ? 0 : 1} />
        <line x1={cx} x2={br} y1={cy} y2={cy} stroke="#f43f5e" strokeWidth={g.outBond < 1.05 ? 5 : 2} strokeDasharray={g.outBond < 1.05 ? undefined : "5 5"} opacity={g.outBond > 2.5 ? 0 : 1} />
        {arms.map(([x, y], i) => ball(cx + x, cy + y, kind === 0 ? "H" : "R", "#64748b", 13))}{ball(cx, cy, "C", "#334155")}{ball(nu, cy, "OH", "#10b981")}{ball(br, cy, "Br", "#f43f5e")}
        {s > 0.02 && s < 0.45 && kind === 0 && <Arrow x1={nu + 22} y1={cy - 24} x2={cx - 22} y2={cy - 24} color="#10b981" />}
        <path d={path(Array.from({ length: 81 }, (_, i) => [40 + i * 5, 315 - E(i / 80) * 70]))} fill="none" stroke="#8b5cf6" strokeWidth={2.5} /><circle cx={40 + s * 400} cy={315 - E(s) * 70} r={6} fill="#f59e0b" />
        <Label x={40} y={H - 8} size={11} color="var(--muted)">Energy along the reaction (shape only, not to scale)</Label>
        <Readout x={W - 180} y={20} rows={[["Stage", stage], ["Rate depends on", kind === 0 ? "RBr and OH⁻" : "RBr only"], ["Best with", kind === 0 ? "1° halide" : "3° halide"], ["Configuration", kind === 0 ? "inverts" : "mostly racemic"]]} />
      </Frame>
    );
  },
};

export { limits, mechanism, probability };
