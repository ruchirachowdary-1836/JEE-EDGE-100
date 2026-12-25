"use client";

import { Arrow, Frame, H, Label, Readout, W, path } from "./svg";
import type { SimDef } from "./types";

// ───────────── Equilibrium A ⇌ 2B, disturbed at t = 4 s ─────────────
export const CHANGES = ["Add more A", "Halve the volume", "Heat it (forward is endothermic)", "Add a catalyst"];
export function equilibriumRun(K: number, change: number) {
  let kb = 0.8, kf = K * kb, A = 1, B = 0; const dt = 0.005, out: { t: number; A: number; B: number }[] = [];
  for (let i = 0; i <= 2000; i++) {
    const t = i * dt;
    if (i === 800) { if (change === 0) A += 0.6; if (change === 1) { A *= 2; B *= 2; } if (change === 2) kf *= 2.5; if (change === 3) { kf *= 4; kb *= 4; } }
    if (i % 10 === 0) out.push({ t, A, B });
    const r = kf * A - kb * B * B; A -= r * dt; B += 2 * r * dt;
  }
  return { out, K1: K, K2: kf / kb };
}
export const equilibrium: SimDef = {
  key: "equilibrium",
  params: [
    { key: "K", label: "Kc at the start", min: 0.2, max: 4, step: 0.1, default: 1 },
    { key: "change", label: "Change made at 4 s", min: 0, max: 3, step: 1, default: 0, options: CHANGES },
  ],
  duration: () => 10,
  stepState: (s) => ({ t: [3.5, 10, 10, 10][s], params: { change: [0, 0, 1, 2][s] } }),
  render: ({ t, params }) => {
    const change = Math.round(params.change), r = equilibriumRun(params.K, change), top = Math.max(1.6, ...r.out.map((p) => Math.max(p.A, p.B))), X = (s: number) => 50 + s * 38, Y = (c: number) => 310 - (c / top) * 250;
    const seen = r.out.filter((p) => p.t <= t + 1e-6), now = seen[seen.length - 1] ?? r.out[0], Q = now.A > 0 ? (now.B * now.B) / now.A : 0, K = t >= 4 ? r.K2 : r.K1;
    return (
      <Frame label="Concentrations as an equilibrium is reached and then disturbed">
        <line x1={50} y1={310} x2={440} y2={310} className="stroke-slate-400" /><line x1={50} y1={40} x2={50} y2={310} className="stroke-slate-400" />
        <Label x={56} y={48} size={11} color="var(--muted)">concentration (M)</Label><Label x={440} y={328} size={11} anchor="end" color="var(--muted)">time (s)</Label>
        {t >= 4 && <><line x1={X(4)} y1={60} x2={X(4)} y2={310} stroke="#f59e0b" strokeDasharray="4 4" /><Label x={X(4) + 5} y={72} size={11} color="#f59e0b">{CHANGES[change]}</Label></>}
        {seen.length > 1 && <><path d={path(seen.map((p) => [X(p.t), Y(p.A)]))} fill="none" stroke="#2b8cff" strokeWidth={3} /><path d={path(seen.map((p) => [X(p.t), Y(p.B)]))} fill="none" stroke="#f43f5e" strokeWidth={3} /></>}
        <Label x={X(now.t) + 6} y={Y(now.A)} size={12} color="#2b8cff">A</Label><Label x={X(now.t) + 6} y={Y(now.B) + 10} size={12} color="#f43f5e">B</Label>
        <Readout x={W - 190} y={30} rows={[["[A]", `${now.A.toFixed(2)} M`], ["[B]", `${now.B.toFixed(2)} M`], ["Q = [B]²/[A]", Q.toFixed(2)], ["Kc now", K.toFixed(2)], ["", Math.abs(Q - K) < 0.02 * Math.max(K, 1) ? "at equilibrium" : Q < K ? "moving forward" : "moving back"]]} />
        <Label x={W - 105} y={160} anchor="middle" size={13}>A(g) ⇌ 2B(g)</Label>
      </Frame>
    );
  },
};

// ───────────── ΔG = ΔH − TΔS ─────────────
export const gibbs: SimDef = {
  key: "gibbs",
  params: [
    { key: "dH", label: "ΔH", min: -100, max: 100, step: 5, default: 60, unit: "kJ/mol" },
    { key: "dS", label: "ΔS", min: -200, max: 200, step: 10, default: 150, unit: "J/K mol" },
    { key: "T", label: "Temperature", min: 50, max: 1000, step: 10, default: 298, unit: "K" },
  ],
  duration: () => 0.01,
  stepState: (s) => ({ t: 0, params: [{ dH: -60, dS: 100 }, { dH: 60, dS: -100 }, { dH: -60, dS: -150 }, { dH: 60, dS: 150 }][s] }),
  render: ({ params: p }) => {
    const dG = (T: number) => p.dH - (T * p.dS) / 1000, Y = (g: number) => 180 - Math.max(-300, Math.min(300, g)) * 0.45, X = (T: number) => 50 + T * 0.38, cross = p.dS !== 0 ? (p.dH * 1000) / p.dS : NaN, g = dG(p.T);
    const say = p.dH < 0 && p.dS >= 0 || p.dH === 0 && p.dS > 0 ? "at every temperature" : p.dH >= 0 && p.dS <= 0 ? "at no temperature" : p.dS > 0 ? `above ${cross.toFixed(0)} K` : `below ${cross.toFixed(0)} K`;
    return (
      <Frame label="Gibbs energy change against temperature">
        <rect x={50} y={180} width={380} height={135} fill="#10b981" fillOpacity={0.08} /><Label x={60} y={306} size={11} color="#10b981">ΔG below 0: spontaneous</Label>
        <line x1={50} y1={180} x2={430} y2={180} className="stroke-slate-400" /><line x1={50} y1={40} x2={50} y2={320} className="stroke-slate-400" />
        {[250, 500, 750, 1000].map((T) => <Label key={T} x={X(T)} y={196} anchor="middle" size={10} color="var(--muted)">{T} K</Label>)}
        <line x1={X(0)} y1={Y(dG(0))} x2={X(1000)} y2={Y(dG(1000))} stroke="#8b5cf6" strokeWidth={3} />
        {cross > 0 && cross < 1000 && <><circle cx={X(cross)} cy={180} r={6} fill="#f59e0b" /><Label x={X(cross)} y={168} anchor="middle" size={11} color="#f59e0b">{cross.toFixed(0)} K</Label></>}
        <circle cx={X(p.T)} cy={Y(g)} r={8} fill={g < 0 ? "#10b981" : "#f43f5e"} stroke="white" strokeWidth={2} />
        <Readout x={W - 190} y={40} rows={[["ΔG at this T", `${g.toFixed(1)} kJ/mol`], ["TΔS", `${((p.T * p.dS) / 1000).toFixed(1)} kJ/mol`], ["now", Math.abs(g) < 0.05 ? "at equilibrium" : g < 0 ? "spontaneous" : "not spontaneous"]]} />
        <Label x={W - 105} y={135} anchor="middle" size={11}>Spontaneous {say}</Label>
      </Frame>
    );
  },
};

// ───────────── Bond polarity ─────────────
export const ATOMS: [string, number, number][] = [["H", 2.2, 16], ["C", 2.55, 24], ["N", 3.04, 23], ["O", 3.44, 22], ["F", 3.98, 21], ["Na", 0.93, 34], ["Mg", 1.31, 31], ["Cl", 3.16, 29], ["K", 0.82, 38], ["Br", 2.96, 32]];
export const bonding: SimDef = {
  key: "bonding",
  params: [
    { key: "a", label: "Atom 1", min: 0, max: 9, step: 1, default: 0, options: ATOMS.map((x) => x[0]) },
    { key: "b", label: "Atom 2", min: 0, max: 9, step: 1, default: 7, options: ATOMS.map((x) => x[0]) },
  ],
  duration: () => Infinity,
  stepState: (s) => ({ t: 1, params: [{ a: 7, b: 7 }, { a: 0, b: 7 }, { a: 0, b: 4 }, { a: 5, b: 7 }][s] }),
  render: ({ t, params }) => {
    const [n1, e1, r1] = ATOMS[Math.round(params.a)], [n2, e2, r2] = ATOMS[Math.round(params.b)], d = Math.abs(e1 - e2), ionic = Math.min(100, 16 * d + 3.5 * d * d), side = e2 > e1 ? 1 : -1, x1 = 170, x2 = 320, y = 180;
    const shift = side * Math.min(1, d / 2) * 60, pair = (x1 + x2) / 2 + shift;
    return (
      <Frame label="How a bonding electron pair is shared">
        <ellipse cx={pair} cy={y} rx={120 - Math.abs(shift) * 0.7} ry={62} fill="#8b5cf6" fillOpacity={0.18} />
        <circle cx={x1} cy={y} r={r1 * 1.5} fill="#2b8cff" fillOpacity={0.85} /><circle cx={x2} cy={y} r={r2 * 1.5} fill="#f59e0b" fillOpacity={0.85} />
        <Label x={x1} y={y + 6} anchor="middle" size={17} color="white">{n1}</Label><Label x={x2} y={y + 6} anchor="middle" size={17} color="white">{n2}</Label>
        {[0, Math.PI].map((o) => <circle key={o} cx={pair + 10 * Math.cos(t * 3 + o)} cy={y + 22 * Math.sin(t * 3 + o)} r={5} fill="#8b5cf6" stroke="white" />)}
        {d >= 0.05 && <><Arrow x1={side > 0 ? x1 : x2} y1={y + 85} x2={side > 0 ? x2 : x1} y2={y + 85} color="#f43f5e" /><Label x={side > 0 ? x1 : x2} y={y - 72} anchor="middle" size={14} color="#f43f5e">δ+</Label><Label x={side > 0 ? x2 : x1} y={y - 72} anchor="middle" size={14} color="#2b8cff">δ−</Label></>}
        <Readout x={W - 190} y={40} rows={[[`χ of ${n1}`, e1.toFixed(2)], [`χ of ${n2} `, e2.toFixed(2)], ["difference", d.toFixed(2)], ["ionic character", `about ${ionic.toFixed(0)}%`]]} />
        <Label x={W - 105} y={150} anchor="middle" size={12}>{d < 0.05 ? "pure covalent" : ionic > 50 ? "mainly ionic" : "polar covalent"}</Label>
        <Label x={20} y={340} size={10} color="var(--muted)">Pauling values. The percentage is the Hannay–Smyth estimate, 16Δχ + 3.5Δχ².</Label>
      </Frame>
    );
  },
};

// ───────────── Two vectors in a plane ─────────────
export function vecs(p: Record<string, number>) {
  const dot = p.ax * p.bx + p.ay * p.by, cross = p.ax * p.by - p.ay * p.bx, a = Math.hypot(p.ax, p.ay), b = Math.hypot(p.bx, p.by);
  return { dot, cross, a, b, angle: a && b ? (Math.acos(Math.max(-1, Math.min(1, dot / (a * b)))) * 180) / Math.PI : NaN, proj: b ? dot / b : NaN };
}
export const vectors: SimDef = {
  key: "vectors",
  params: [
    { key: "ax", label: "a, x part", min: -5, max: 5, step: 0.5, default: 3 }, { key: "ay", label: "a, y part", min: -3, max: 3, step: 0.5, default: 2 },
    { key: "bx", label: "b, x part", min: -5, max: 5, step: 0.5, default: 4 }, { key: "by", label: "b, y part", min: -3, max: 3, step: 0.5, default: -1 },
    { key: "show", label: "Show", min: 0, max: 2, step: 1, default: 0, options: ["Sum a + b", "Projection of a on b", "Area |a × b|"] },
  ],
  duration: () => Infinity,
  stepState: (s) => ({ t: 0, params: [{ ax: 3, ay: 2, bx: 2, by: -1, show: 0 }, { ax: 2, ay: 3, bx: 5, by: 0, show: 1 }, { ax: 1, ay: 2, bx: 4, by: 1, show: 2 }, { ax: 2, ay: 1, bx: -1, by: 2, show: 1 }][s] }),
  render: ({ params: p }) => {
    const S = 38, ox = 225, oy = 185, X = (x: number) => ox + x * S, Y = (y: number) => oy - y * S, v = vecs(p), mode = Math.round(p.show), px = v.b ? (v.proj * p.bx) / v.b : 0, py = v.b ? (v.proj * p.by) / v.b : 0;
    return (
      <Frame label="Two vectors, their sum, projection and area">
        {Array.from({ length: 11 }, (_, i) => <line key={i} x1={X(i - 5)} y1={10} x2={X(i - 5)} y2={350} className="stroke-slate-400" strokeOpacity={i === 5 ? 0.9 : 0.15} />)}{Array.from({ length: 9 }, (_, i) => <line key={i} x1={20} y1={Y(i - 4)} x2={430} y2={Y(i - 4)} className="stroke-slate-400" strokeOpacity={i === 4 ? 0.9 : 0.15} />)}
        {mode === 2 && <path d={`${path([[X(0), Y(0)], [X(p.ax), Y(p.ay)], [X(p.ax + p.bx), Y(p.ay + p.by)], [X(p.bx), Y(p.by)]])} Z`} fill="#8b5cf6" fillOpacity={0.25} stroke="#8b5cf6" strokeDasharray="4 4" />}
        {mode === 0 && <><line x1={X(p.ax)} y1={Y(p.ay)} x2={X(p.ax + p.bx)} y2={Y(p.ay + p.by)} stroke="#94a3b8" strokeDasharray="4 4" /><line x1={X(p.bx)} y1={Y(p.by)} x2={X(p.ax + p.bx)} y2={Y(p.ay + p.by)} stroke="#94a3b8" strokeDasharray="4 4" /><Arrow x1={X(0)} y1={Y(0)} x2={X(p.ax + p.bx)} y2={Y(p.ay + p.by)} color="#8b5cf6" width={3} /></>}
        {mode === 1 && <><line x1={X(p.ax)} y1={Y(p.ay)} x2={X(px)} y2={Y(py)} stroke="#94a3b8" strokeDasharray="4 4" /><Arrow x1={X(0)} y1={Y(0)} x2={X(px)} y2={Y(py)} color="#10b981" width={6} /></>}
        <Arrow x1={X(0)} y1={Y(0)} x2={X(p.ax)} y2={Y(p.ay)} color="#2b8cff" width={3} /><Arrow x1={X(0)} y1={Y(0)} x2={X(p.bx)} y2={Y(p.by)} color="#f59e0b" width={3} />
        <Label x={X(p.ax) + 6} y={Y(p.ay) - 6} size={14} color="#2b8cff">a</Label><Label x={X(p.bx) + 6} y={Y(p.by) + 14} size={14} color="#f59e0b">b</Label>
        <Readout x={W - 190} y={30} rows={[["|a|, |b|", `${v.a.toFixed(2)}, ${v.b.toFixed(2)}`], ["a · b", v.dot.toFixed(2)], ["angle", Number.isFinite(v.angle) ? `${v.angle.toFixed(1)}°` : "–"], ["a × b (z part)", v.cross.toFixed(2)], ["projection of a on b", Number.isFinite(v.proj) ? v.proj.toFixed(2) : "–"], ["|a + b|", Math.hypot(p.ax + p.bx, p.ay + p.by).toFixed(2)]]} />
      </Frame>
    );
  },
};

// ───────────── Surfaces z = f(x, y) ─────────────
const SURF: { name: string; f: (x: number, y: number) => number; note: string }[] = [
  { name: "Plane: x + 2y + 2z = 4", f: (x, y) => (4 - x - 2 * y) / 2, note: "distance from the origin 4/3" },
  { name: "Bowl: z = (x² + y²)/3", f: (x, y) => (x * x + y * y) / 3, note: "level curves are circles" },
  { name: "Saddle: z = (x² − y²)/3", f: (x, y) => (x * x - y * y) / 3, note: "up one way, down the other" },
  { name: "Cone: z = √(x² + y²)", f: (x, y) => Math.hypot(x, y), note: "slope 45° in every direction" },
  { name: "Ripple: z = cos(2r)", f: (x, y) => Math.cos(2 * Math.hypot(x, y)), note: "r is the distance from the z-axis" },
];
export const surface: SimDef = {
  key: "surface",
  params: [
    { key: "fn", label: "Surface", min: 0, max: SURF.length - 1, step: 1, default: 0, options: SURF.map((s) => s.name) },
    { key: "tilt", label: "Look down from", min: 5, max: 85, step: 5, default: 25, unit: "°" },
    { key: "cut", label: "Cut at x", min: -2, max: 2, step: 0.1, default: 0 },
  ],
  duration: () => Infinity,
  stepState: (s) => ({ t: 3, params: { fn: [0, 1, 2, 3][s] } }),
  render: ({ t, params: p }) => {
    const F = SURF[Math.round(p.fn)], th = t * 0.35 + 0.6, el = (p.tilt * Math.PI) / 180, S = 62;
    const proj = (x: number, y: number, z: number): [number, number] => { const u = x * Math.cos(th) - y * Math.sin(th), w = x * Math.sin(th) + y * Math.cos(th); return [225 + u * S, 200 - (z * Math.cos(el) - w * Math.sin(el)) * S]; };
    const line = (g: (s: number) => [number, number]) => path(Array.from({ length: 33 }, (_, i) => { const [x, y] = g(-2 + i / 8); return proj(x, y, Math.max(-3, Math.min(3, F.f(x, y)))); })), marks = Array.from({ length: 13 }, (_, i) => -2 + i / 3);
    const ax = (x: number, y: number, z: number, n: string) => { const [a, b] = proj(0, 0, 0), [c, d] = proj(x, y, z); return <g key={n}><Arrow x1={a} y1={b} x2={c} y2={d} color="#94a3b8" width={1.8} /><Label x={c + 4} y={d} size={12}>{n}</Label></g>; };
    return (
      <Frame label={`Turning view of ${F.name}`}>
        {marks.map((m) => <g key={m}><path d={line((s) => [m, s])} fill="none" stroke="#2b8cff" strokeOpacity={0.65} /><path d={line((s) => [s, m])} fill="none" stroke="#8b5cf6" strokeOpacity={0.65} /></g>)}
        <path d={line((s) => [p.cut, s])} fill="none" stroke="#f59e0b" strokeWidth={3.5} />{ax(2.6, 0, 0, "x")}{ax(0, 2.6, 0, "y")}{ax(0, 0, 2.6, "z")}
        <Label x={14} y={24} size={12}>{F.name}</Label><Label x={14} y={344} size={11} color="var(--muted)">Orange: the slice at x = {p.cut.toFixed(1)}. {F.note[0].toUpperCase() + F.note.slice(1)}.</Label>
      </Frame>
    );
  },
};

// ───────────── Line and circle ─────────────
export function lineCircle(p: Record<string, number>) {
  const d = Math.abs(p.m * p.h - p.k + p.c) / Math.sqrt(p.m * p.m + 1), A = 1 + p.m * p.m, B = 2 * (p.m * (p.c - p.k) - p.h), C = p.h * p.h + (p.c - p.k) ** 2 - p.r * p.r, D = B * B - 4 * A * C;
  return { d, D, xs: D > 1e-9 ? [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)] : Math.abs(D) <= 1e-9 ? [-B / (2 * A)] : [], chord: p.r > d ? 2 * Math.sqrt(p.r * p.r - d * d) : 0 };
}
export const circleline: SimDef = {
  key: "circleline",
  params: [
    { key: "h", label: "Centre x", min: -3, max: 3, step: 0.5, default: 0 }, { key: "k", label: "Centre y", min: -2, max: 2, step: 0.5, default: 0 }, { key: "r", label: "Radius", min: 0.5, max: 4, step: 0.1, default: 3 },
    { key: "m", label: "Slope of the line", min: -3, max: 3, step: 0.05, default: 0.75 }, { key: "c", label: "Intercept", min: -5, max: 5, step: 0.05, default: 1 },
  ],
  duration: () => Infinity,
  stepState: (s) => ({ t: 0, params: { h: 0, k: 0, r: 3, m: 0.75, c: [0, 1, 3.75, 4.8][s] } }),
  render: ({ params: p }) => {
    const S = 37, ox = 225, oy = 180, X = (x: number) => ox + x * S, Y = (y: number) => oy - y * S, q = lineCircle(p), fx = (p.h + p.m * (p.k - p.c)) / (1 + p.m * p.m), say = q.xs.length === 2 ? "cuts in two points" : q.xs.length === 1 ? "touches (tangent)" : "misses the circle";
    return (
      <Frame label="A line and a circle">
        <clipPath id="lc"><rect x={10} y={10} width={430} height={340} /></clipPath>
        <line x1={10} y1={oy} x2={440} y2={oy} className="stroke-slate-400" /><line x1={ox} y1={10} x2={ox} y2={350} className="stroke-slate-400" />
        <g clipPath="url(#lc)"><circle cx={X(p.h)} cy={Y(p.k)} r={p.r * S} fill="#2b8cff" fillOpacity={0.08} stroke="#2b8cff" strokeWidth={3} /><line x1={X(-7)} y1={Y(-7 * p.m + p.c)} x2={X(7)} y2={Y(7 * p.m + p.c)} stroke="#8b5cf6" strokeWidth={3} />
          <line x1={X(p.h)} y1={Y(p.k)} x2={X(fx)} y2={Y(p.m * fx + p.c)} stroke="#10b981" strokeWidth={2} strokeDasharray="5 4" /><circle cx={X(p.h)} cy={Y(p.k)} r={4} fill="#2b8cff" />{q.xs.map((x) => <circle key={x} cx={X(x)} cy={Y(p.m * x + p.c)} r={6} fill="#f59e0b" stroke="white" strokeWidth={2} />)}</g>
        <Readout x={W - 190} y={30} rows={[["distance d (green)", q.d.toFixed(2)], ["radius r", p.r.toFixed(2)], ["discriminant", q.D.toFixed(2)], ["chord", q.chord ? q.chord.toFixed(2) : "–"]]} />
        <Label x={W - 105} y={140} anchor="middle" size={12}>The line {say}</Label>
        {q.xs.map((x, i) => <Label key={x} x={W - 105} y={164 + i * 18} anchor="middle" size={11} color="#f59e0b">({x.toFixed(2)}, {(p.m * x + p.c).toFixed(2)})</Label>)}
        <Label x={14} y={H - 8} size={11} color="var(--muted)">y = {p.m.toFixed(2)}x {p.c < 0 ? "−" : "+"} {Math.abs(p.c).toFixed(2)}</Label>
      </Frame>
    );
  },
};
