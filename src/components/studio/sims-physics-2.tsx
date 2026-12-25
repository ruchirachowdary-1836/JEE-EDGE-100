"use client";

import { Arrow, Frame, H, Label, Readout, W, path } from "./svg";
import type { SimDef } from "./types";

const G = 10;
const deg = (d: number) => (d * Math.PI) / 180;
const f1 = (x: number) => (Math.abs(x) < 0.05 ? "0.0" : x.toFixed(1));

// ───────────── Block on a rough incline ─────────────
/** a > 0 is down the slope. μ is used for both static and kinetic friction. */
export function slide(p: Record<string, number>) {
  const N = p.m * G * Math.cos(deg(p.angle)), drive = p.m * G * Math.sin(deg(p.angle)) - p.F, max = p.mu * N;
  const still = Math.abs(drive) <= max + 1e-9;
  return { N, drive, max, still, friction: still ? Math.abs(drive) : max, a: still ? 0 : (drive - Math.sign(drive) * max) / p.m };
}
export const incline: SimDef = {
  key: "incline",
  params: [
    { key: "angle", label: "Slope angle", min: 0, max: 60, step: 1, default: 30, unit: "°" },
    { key: "mu", label: "Friction coefficient μ", min: 0, max: 1, step: 0.05, default: 0.3 },
    { key: "m", label: "Mass", min: 1, max: 10, step: 1, default: 2, unit: "kg" },
    { key: "F", label: "Push up the slope", min: 0, max: 80, step: 1, default: 0, unit: "N" },
  ],
  duration: (p) => { const { a } = slide(p); return a ? Math.min(6, Math.sqrt(6 / Math.abs(a))) : 3; },
  stepState: (s) => ({ t: [0, 0, 0.6, 0.6][s], params: [{ angle: 20, mu: 0.5, m: 2, F: 0 }, { angle: 26, mu: 0.5, m: 2, F: 0 }, { angle: 40, mu: 0.3, m: 2, F: 0 }, { angle: 30, mu: 0.3, m: 2, F: 20 }][s] }),
  render: ({ t, params }) => {
    const s = slide(params), th = deg(params.angle), x = 0.5 * s.a * t * t; // metres down the slope from the middle
    const ox = 60, oy = 320, L = 380, along = L / 2 - x * (L / 2 - 30) / 3;
    const px = ox + along * Math.cos(th), py = oy - along * Math.sin(th), nx = -Math.sin(th), ny = -Math.cos(th);
    const cx = px + nx * 18, cy = py + ny * 18, k = 70 / (params.m * G);
    const dir = s.drive > 0 ? 1 : -1; // friction points up the slope when the block tends to go down
    return (
      <Frame label="Block on a rough inclined plane">
        <path d={`M${ox},${oy} L${ox + L * Math.cos(th)},${oy - L * Math.sin(th)} L${ox + L * Math.cos(th)},${oy} Z`} fill="#94a3b8" fillOpacity={0.18} className="stroke-slate-400" />
        <rect x={-18} y={-18} width={36} height={36} rx={4} fill="#8b5cf6" transform={`translate(${cx},${cy}) rotate(${-params.angle})`} />
        <Arrow x1={cx} y1={cy} x2={cx} y2={cy + 70} color="#f43f5e" />
        <Arrow x1={cx} y1={cy} x2={cx + nx * s.N * k} y2={cy + ny * s.N * k} color="#10b981" />
        <Arrow x1={cx} y1={cy} x2={cx + dir * Math.cos(th) * s.friction * k} y2={cy - dir * Math.sin(th) * s.friction * k} color="#f59e0b" />
        {params.F > 0 && <Arrow x1={cx} y1={cy + 6} x2={cx + Math.cos(th) * params.F * k} y2={cy + 6 - Math.sin(th) * params.F * k} color="#2b8cff" />}
        <Label x={14} y={24} size={11} color="var(--muted)">red mg · green N · orange friction{params.F > 0 ? " · blue push" : ""}</Label>
        <Readout x={W - 190} y={14} rows={[["mg sin θ − F", `${f1(s.drive)} N`], ["N", `${f1(s.N)} N`], ["largest friction μN", `${f1(s.max)} N`], ["friction now", `${f1(s.friction)} N`], ["acceleration", `${s.a ? Math.abs(s.a).toFixed(2) : "0"} m/s²`], ["", s.still ? "at rest" : s.a > 0 ? "slides down" : "slides up"]]} />
      </Frame>
    );
  },
};

// ───────────── Vertical circle on a string ─────────────
/** Bob on a 1 m string, started at the bottom with speed k√(gL). Returns the state at time t. */
export function verticalCircle(k: number, t: number) {
  const L = 1, dt = 0.002, v0 = k * Math.sqrt(G * L);
  let th = 0, w = v0 / L, time = 0;
  const tension = (a: number, om: number) => L * om * om + G * Math.cos(a); // per kilogram
  while (time < t) {
    const wm = w - (G / L) * Math.sin(th) * (dt / 2);
    th += wm * dt; w = wm - (G / L) * Math.sin(th) * (dt / 2); time += dt;
    if (tension(th, w) < 0) {
      // the string is slack: free flight until it would pull tight again
      const x0 = L * Math.sin(th), y0 = -L * Math.cos(th), vx = L * w * Math.cos(th), vy = L * w * Math.sin(th);
      let s = 0;
      const at = (u: number) => [x0 + vx * u, y0 + vy * u - (G * u * u) / 2] as const;
      while (time + s < t) { s += dt; const [x, y] = at(s); if (s > 0.02 && x * x + y * y >= L * L) break; }
      const [x, y] = at(s);
      return { x, y, v: Math.hypot(vx, vy - G * s), tension: 0, slack: true, th, over: time + s < t };
    }
  }
  return { x: L * Math.sin(th), y: -L * Math.cos(th), v: Math.abs(L * w), tension: tension(th, w), slack: false, th, over: false };
}
export const circular: SimDef = {
  key: "circular",
  params: [
    { key: "k", label: "Speed at the bottom ÷ √(gL)", min: 0.5, max: 3, step: 0.05, default: 2.3 },
    { key: "m", label: "Mass", min: 0.5, max: 5, step: 0.5, default: 1, unit: "kg" },
  ],
  duration: (p) => { if (p.k * p.k <= 2 || p.k * p.k >= 5) return 6; for (let t = 0.1; t < 4; t += 0.02) if (verticalCircle(p.k, t).over) return t; return 4; },
  stepState: (s) => ({ t: [0, 0.35, 0.6, 0.75][s], params: { k: [1.3, 1.3, 2, 2.3][s] } }),
  render: ({ t, params }) => {
    const s = verticalCircle(params.k, t), cx = 220, cy = 180, R = 120, x = cx + s.x * R, y = cy - s.y * R, k2 = params.k ** 2;
    const say = k2 <= 2 ? "swings, never passes the string's level" : k2 < 5 ? "string goes slack before the top" : "completes the circle";
    return (
      <Frame label="Bob moving in a vertical circle on a string">
        <circle cx={cx} cy={cy} r={R} fill="none" className="stroke-slate-400" strokeDasharray="4 4" />
        <path d={s.slack ? `M${cx},${cy} Q${(cx + x) / 2 + 18},${(cy + y) / 2 + 26} ${x},${y}` : `M${cx},${cy} L${x},${y}`} fill="none" stroke="#94a3b8" strokeWidth={2} />
        <circle cx={cx} cy={cy} r={4} fill="#94a3b8" /><circle cx={x} cy={y} r={11} fill="#2b8cff" stroke="white" strokeWidth={2} />
        <Arrow x1={x} y1={y} x2={x} y2={y + 38} color="#f43f5e" />
        {!s.slack && <Arrow x1={x} y1={y} x2={x + ((cx - x) / R) * Math.min(95, s.tension * 1.4)} y2={y + ((cy - y) / R) * Math.min(95, s.tension * 1.4)} color="#10b981" />}
        <Label x={14} y={24} size={11} color="var(--muted)">red weight · green tension · string 1 m</Label>
        <Readout x={W - 190} y={14} rows={[["v² at bottom", `${k2.toFixed(2)} gL`], ["speed now", `${s.v.toFixed(2)} m/s`], ["tension now", `${(s.tension * params.m).toFixed(1)} N`], ["height now", `${(s.y + 1).toFixed(2)} m`]]} />
        <Label x={W - 105} y={130} anchor="middle" size={11}>{say}</Label>
      </Frame>
    );
  },
};

// ───────────── Rolling race ─────────────
const BODIES = [["Solid sphere", 2 / 5, "#2b8cff"], ["Solid disc", 1 / 2, "#10b981"], ["Hollow sphere", 2 / 3, "#f59e0b"], ["Ring", 1, "#f43f5e"]] as const;
export const rolling: SimDef = {
  key: "rolling",
  params: [
    { key: "angle", label: "Slope angle", min: 5, max: 45, step: 1, default: 20, unit: "°" },
    { key: "L", label: "Slope length", min: 1, max: 10, step: 0.5, default: 5, unit: "m" },
  ],
  duration: (p) => Math.sqrt((2 * p.L * 2) / (G * Math.sin(deg(p.angle)))),
  stepState: (s, p) => ({ t: Math.sqrt((4 * p.L) / (G * Math.sin(deg(p.angle)))) * [0, 0.5, 0.84, 1][s] }),
  render: ({ t, params }) => (
    <Frame label="Four bodies rolling down a slope without slipping">
      {BODIES.map(([name, b, c], i) => {
        const a = (G * Math.sin(deg(params.angle))) / (1 + b), T = Math.sqrt((2 * params.L) / a), s = Math.min(params.L, 0.5 * a * t * t), y = 60 + i * 72, x = 40 + (s / params.L) * 400, spin = (s / 0.2) * (180 / Math.PI);
        return <g key={name}><line x1={40} y1={y + 18} x2={460} y2={y + 18} className="stroke-slate-400" /><Label x={40} y={y - 22} size={11} color={c}>{name}</Label>
          <g transform={`translate(${x},${y}) rotate(${spin})`}><circle r={17} fill={i === 0 || i === 1 ? c : "none"} fillOpacity={0.35} stroke={c} strokeWidth={i === 3 ? 5 : 2.5} /><line x1={0} y1={0} x2={0} y2={-16} stroke={c} strokeWidth={2} /></g>
          <Label x={490} y={y - 2} size={11}>a = {a.toFixed(2)} m/s²</Label><Label x={490} y={y + 14} size={11} color="var(--muted)">{t >= T ? `finished in ${T.toFixed(2)} s` : `I = ${b === 1 ? "" : b === 2 / 5 ? "⅖" : b === 1 / 2 ? "½" : "⅔"}MR²`}</Label></g>;
      })}
      <line x1={458} y1={24} x2={458} y2={310} stroke="#8b5cf6" strokeDasharray="5 4" /><Label x={458} y={334} anchor="middle" size={11} color="#8b5cf6">finish</Label>
    </Frame>
  ),
};

// ───────────── Collision in one line ─────────────
export function collide(m1: number, m2: number, u1: number, u2: number, e: number) {
  const M = m1 + m2, P = m1 * u1 + m2 * u2;
  return u1 > u2 ? { v1: (P - m2 * e * (u1 - u2)) / M, v2: (P + m1 * e * (u1 - u2)) / M, hit: true } : { v1: u1, v2: u2, hit: false };
}
export const collision: SimDef = {
  key: "collision",
  params: [
    { key: "m1", label: "Mass 1", min: 1, max: 10, step: 1, default: 2, unit: "kg" },
    { key: "m2", label: "Mass 2", min: 1, max: 10, step: 1, default: 2, unit: "kg" },
    { key: "u1", label: "Velocity 1", min: -5, max: 10, step: 1, default: 6, unit: "m/s" },
    { key: "u2", label: "Velocity 2", min: -10, max: 5, step: 1, default: 0, unit: "m/s" },
    { key: "e", label: "Restitution e", min: 0, max: 1, step: 0.05, default: 1 },
  ],
  duration: () => 4,
  stepState: (s) => ({ t: [0, 4, 4, 4][s], params: [{ m1: 2, m2: 2, u1: 6, u2: 0, e: 1 }, { m1: 2, m2: 2, u1: 6, u2: 0, e: 1 }, { m1: 2, m2: 2, u1: 6, u2: 0, e: 0 }, { m1: 10, m2: 1, u1: 6, u2: 0, e: 1 }][s] }),
  render: ({ t, params: p }) => {
    const { v1, v2, hit } = collide(p.m1, p.m2, p.u1, p.u2, p.e), scale = 16, r1 = 14 + p.m1 * 1.6, r2 = 14 + p.m2 * 1.6, tc = hit ? 1.6 : 0, y = 170;
    // the bodies meet at x = 320 when t = 1.6 s
    const x1 = 320 - r1 + (t - tc) * scale * (t < tc || !hit ? p.u1 : v1) * 1.6, x2 = 320 + r2 + (t - tc) * scale * (t < tc || !hit ? p.u2 : v2) * 1.6;
    const before = t < tc || !hit, a = before ? p.u1 : v1, b = before ? p.u2 : v2;
    const ke = (x: number, z: number) => 0.5 * p.m1 * x * x + 0.5 * p.m2 * z * z;
    return (
      <Frame label="Head-on collision of two bodies">
        <line x1={0} y1={y + 32} x2={W} y2={y + 32} className="stroke-slate-400" />
        <rect x={x1 - r1} y={y + 32 - 2 * r1} width={2 * r1} height={2 * r1} rx={6} fill="#2b8cff" /><rect x={x2 - r2} y={y + 32 - 2 * r2} width={2 * r2} height={2 * r2} rx={6} fill="#f59e0b" />
        <Label x={x1} y={y + 52} anchor="middle" size={11}>{p.m1} kg</Label><Label x={x2} y={y + 52} anchor="middle" size={11}>{p.m2} kg</Label>
        <Arrow x1={x1} y1={y - 40} x2={x1 + a * 9} y2={y - 40} color="#2b8cff" /><Arrow x1={x2} y1={y - 40} x2={x2 + b * 9} y2={y - 40} color="#f59e0b" />
        <Label x={20} y={26} size={12}>{!hit ? "They never meet: body 1 is not catching up." : before ? "Before" : p.e === 0 ? "After: they move together" : "After"}</Label>
        <Readout x={20} y={256} rows={[["velocity 1", `${a.toFixed(2)} m/s`], ["velocity 2", `${b.toFixed(2)} m/s`], ["momentum", `${(p.m1 * a + p.m2 * b).toFixed(1)} kg m/s`]]} />
        <Readout x={W - 190} y={256} rows={[["kinetic energy", `${ke(a, b).toFixed(1)} J`], ["at the start", `${ke(p.u1, p.u2).toFixed(1)} J`], ["lost", `${(ke(p.u1, p.u2) - ke(a, b)).toFixed(1)} J`]]} />
      </Frame>
    );
  },
};

// ───────────── Orbit (GM = 1, start at r = 1 with k times the circular speed) ─────────────
export function orbitAt(k: number, t: number) {
  let x = 1, y = 0, vx = 0, vy = k; const n = Math.max(1, Math.ceil(t / 0.004)), h = t / n;
  for (let i = 0; i < n; i++) { let r3 = Math.hypot(x, y) ** 3; vx -= (x / r3) * (h / 2); vy -= (y / r3) * (h / 2); x += vx * h; y += vy * h; r3 = Math.hypot(x, y) ** 3; vx -= (x / r3) * (h / 2); vy -= (y / r3) * (h / 2); }
  return { x, y, vx, vy };
}
export const orbit: SimDef = {
  key: "orbit",
  params: [{ key: "k", label: "Launch speed ÷ circular speed", min: 0.6, max: 1.5, step: 0.02, default: 1.2 }],
  duration: (p) => (p.k < 1.34 ? (2 * Math.PI * (1 / (2 - p.k * p.k)) ** 1.5) / 3 : 14),
  stepState: (s) => { const k = [1, 1.2, 1.2, 1.46][s], T = (2 * Math.PI * (1 / (2 - Math.min(1.3, k) ** 2)) ** 1.5) / 3; return { t: [T / 8, 0, T / 2, 8][s], params: { k } }; },
  render: ({ t, params: { k }, duration }) => {
    const a = 1 / (2 - k * k), bound = k * k < 2, far = bound ? Math.max(1, 2 * a - 1) : 8, view = Math.min(8, far), S = Math.min(300 / (view + 1), 110), ox = W - 200 - S * 1.05, oy = H / 2;
    const now = orbitAt(k, t * 3), r = Math.hypot(now.x, now.y), v = Math.hypot(now.vx, now.vy);
    const trail: [number, number][] = []; const span = Math.min(duration, bound ? duration : t || 0.1) * 3;
    let p = { x: 1, y: 0, vx: 0, vy: k }; const steps = 260, h = span / steps;
    for (let i = 0; i <= steps; i++) { trail.push([ox + p.x * S, oy - p.y * S]); for (let j = 0; j < 8; j++) { const g = h / 8; let r3 = Math.hypot(p.x, p.y) ** 3; const mx = p.vx - (p.x / r3) * (g / 2), my = p.vy - (p.y / r3) * (g / 2); p = { x: p.x + mx * g, y: p.y + my * g, vx: mx, vy: my }; r3 = Math.hypot(p.x, p.y) ** 3; p.vx -= (p.x / r3) * (g / 2); p.vy -= (p.y / r3) * (g / 2); } }
    const x = ox + now.x * S, y = oy - now.y * S;
    return (
      <Frame label="Satellite orbit for different launch speeds">
        <path d={path(trail)} fill="none" className="stroke-slate-400" strokeDasharray="4 4" />
        <circle cx={ox} cy={oy} r={Math.max(8, S * 0.16)} fill="#f59e0b" /><circle cx={x} cy={y} r={7} fill="#2b8cff" stroke="white" strokeWidth={2} />
        <Arrow x1={x} y1={y} x2={x + now.vx * 45} y2={y - now.vy * 45} color="#10b981" /><Arrow x1={x} y1={y} x2={x - (now.x / r) * Math.min(60, 40 / (r * r))} y2={y + (now.y / r) * Math.min(60, 40 / (r * r))} color="#f43f5e" />
        <Label x={14} y={24} size={11} color="var(--muted)">green velocity · red pull</Label>
        <Readout x={W - 190} y={14} rows={[["path", Math.abs(k - 1) < 0.005 ? "circle" : bound ? "ellipse" : "escapes"], ["distance", `${r.toFixed(2)} r₀`], ["speed", `${v.toFixed(2)} v₀`], ["r × v⊥ (constant)", (now.x * now.vy - now.y * now.vx).toFixed(2)], ["total energy", `${(0.5 * k * k - 1).toFixed(2)} GMm/r₀`]]} />
        <Label x={W - 105} y={140} anchor="middle" size={10} color="var(--muted)">v₀ is the circular speed at r₀</Label>
      </Frame>
    );
  },
};

// ───────────── Two resistors and a real cell ─────────────
export function twoResistors(p: Record<string, number>) {
  const parallel = Math.round(p.join) === 1, R = parallel ? (p.R1 * p.R2) / (p.R1 + p.R2) : p.R1 + p.R2, I = p.E / (R + p.r), V = I * R;
  return { parallel, R, I, V, I1: parallel ? V / p.R1 : I, I2: parallel ? V / p.R2 : I };
}
export const circuit: SimDef = {
  key: "circuit",
  params: [
    { key: "join", label: "Join", min: 0, max: 1, step: 1, default: 0, options: ["Series", "Parallel"] },
    { key: "E", label: "Cell EMF", min: 1, max: 24, step: 1, default: 12, unit: "V" },
    { key: "r", label: "Internal resistance", min: 0, max: 5, step: 0.5, default: 1, unit: "Ω" },
    { key: "R1", label: "R₁", min: 1, max: 20, step: 1, default: 4, unit: "Ω" },
    { key: "R2", label: "R₂", min: 1, max: 20, step: 1, default: 6, unit: "Ω" },
  ],
  duration: () => Infinity,
  stepState: (s) => ({ t: 1, params: [{ join: 0, E: 12, r: 0, R1: 4, R2: 8 }, { join: 1, E: 12, r: 0, R1: 4, R2: 12 }, { join: 0, E: 12, r: 2, R1: 4, R2: 6 }, { join: 0, E: 12, r: 5, R1: 2, R2: 3 }][s] }),
  render: ({ t, params }) => {
    const c = twoResistors(params);
    const dots = (pts: [number, number][], I: number, color: string) => {
      const seg = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])), len = seg.reduce((a, b) => a + b, 0);
      return Array.from({ length: Math.round(len / 34) }, (_, i) => { let d = (i * 34 + t * I * 18) % len, j = 0; while (d > seg[j] && j < seg.length - 1) d -= seg[j++]; const u = d / seg[j]; return <circle key={i} cx={pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u} cy={pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u} r={3} fill={color} />; });
    };
    const box = (x: number, y: number, name: string, val: string, color: string) => <g><rect x={x - 32} y={y - 13} width={64} height={26} rx={4} className="fill-[var(--surface)]" stroke={color} strokeWidth={2.5} /><Label x={x} y={y + 4} anchor="middle" size={11}>{name}</Label><Label x={x} y={y - 20} anchor="middle" size={10} color="var(--muted)">{val}</Label></g>;
    const L = 50, Rr = 410, T = 80, B = 290;
    const loop1: [number, number][] = c.parallel ? [[L, B], [L, T], [Rr, T], [Rr, B], [L, B]] : [[L, B], [L, T], [Rr, T], [Rr, B], [L, B]];
    return (
      <Frame label="Two resistors joined to a cell">
        <path d={path(loop1)} fill="none" className="stroke-slate-400" strokeWidth={2} />{c.parallel && <line x1={L} y1={185} x2={Rr} y2={185} className="stroke-slate-400" strokeWidth={2} />}
        {c.parallel ? <>{dots([[L, B], [L, T], [Rr, T], [Rr, B], [L, B]], c.I1, "#2b8cff")}{dots([[L, 185], [Rr, 185]], c.I2, "#f59e0b")}</> : dots(loop1, c.I, "#2b8cff")}
        {c.parallel ? <>{box(230, T, "R₁", `${c.I1.toFixed(2)} A`, "#2b8cff")}{box(230, 185, "R₂", `${c.I2.toFixed(2)} A`, "#f59e0b")}</> : <>{box(150, T, "R₁", `${(c.I * params.R1).toFixed(2)} V`, "#2b8cff")}{box(310, T, "R₂", `${(c.I * params.R2).toFixed(2)} V`, "#f59e0b")}</>}
        <rect x={190} y={B - 16} width={80} height={32} className="fill-[var(--surface)]" /><line x1={215} y1={B - 16} x2={215} y2={B + 16} stroke="currentColor" strokeWidth={2} /><line x1={225} y1={B - 8} x2={225} y2={B + 8} stroke="currentColor" strokeWidth={5} /><line x1={190} y1={B} x2={215} y2={B} className="stroke-slate-400" strokeWidth={2} /><line x1={225} y1={B} x2={270} y2={B} className="stroke-slate-400" strokeWidth={2} />
        <Label x={230} y={B + 34} anchor="middle" size={11}>{params.E} V, r = {params.r} Ω</Label>
        <Readout x={W - 190} y={70} rows={[["combined R", `${c.R.toFixed(2)} Ω`], ["current I", `${c.I.toFixed(2)} A`], ["terminal voltage", `${c.V.toFixed(2)} V`], ["power in R₁", `${(c.I1 ** 2 * params.R1).toFixed(1)} W`], ["power in R₂", `${(c.I2 ** 2 * params.R2).toFixed(1)} W`], ["lost in the cell", `${(c.I ** 2 * params.r).toFixed(1)} W`]]} />
      </Frame>
    );
  },
};

// ───────────── Proton in a uniform magnetic field ─────────────
const MP_E = 1.0440e-8; // m/q of a proton, kg/C
export function helix(vMm: number, B: number, angle: number) {
  const v = vMm * 1e6, r = (MP_E * v * Math.sin(deg(angle))) / B, T = (2 * Math.PI * MP_E) / B;
  return { r, T, pitch: v * Math.cos(deg(angle)) * T };
}
export const magnetic: SimDef = {
  key: "magnetic",
  params: [
    { key: "v", label: "Speed", min: 0.5, max: 5, step: 0.5, default: 2, unit: "× 10⁶ m/s" },
    { key: "B", label: "Magnetic field", min: 0.1, max: 1, step: 0.05, default: 0.3, unit: "T" },
    { key: "angle", label: "Angle between v and B", min: 0, max: 90, step: 5, default: 90, unit: "°" },
    { key: "q", label: "Particle", min: 0, max: 1, step: 1, default: 0, options: ["Proton (+e)", "Antiproton (−e)"] },
  ],
  duration: () => Infinity,
  stepState: (s) => ({ t: [0.4, 1, 1, 1.6][s], params: [{ v: 2, B: 0.3, angle: 90 }, { v: 4, B: 0.3, angle: 90 }, { v: 2, B: 0.6, angle: 90 }, { v: 2, B: 0.3, angle: 60 }][s] }),
  render: ({ t, params: p }) => {
    const h = helix(p.v, p.B, p.angle), sgn = Math.round(p.q) ? -1 : 1, S = Math.min(500, 110 / Math.max(h.r, 1e-9)), w = (2 * Math.PI) / (4 * (0.3 / p.B)), flat = p.angle === 90;
    const drift = p.angle === 0 ? 130 : Math.min(260, h.pitch * S), ox = flat ? 230 : 60, oy = 180, ph = w * t, R = h.r * S;
    // B points right for the helix view, and out of the page for the circle
    const at = (a: number): [number, number] => flat ? [ox + R * Math.cos(-sgn * a), oy - R * Math.sin(-sgn * a)] : [ox + (drift * a) / (2 * Math.PI) + R * 0.35 * Math.sin(a), oy - R * Math.cos(a) * sgn];
    const loops = flat ? 1 : Math.max(1, Math.floor(400 / Math.max(drift, 40))), now = at(ph % (2 * Math.PI * loops));
    return (
      <Frame label="Charged particle in a uniform magnetic field">
        {flat ? Array.from({ length: 40 }, (_, i) => <g key={i}><circle cx={40 + (i % 8) * 54} cy={45 + Math.floor(i / 8) * 68} r={5} fill="none" stroke="#94a3b8" opacity={0.6} /><circle cx={40 + (i % 8) * 54} cy={45 + Math.floor(i / 8) * 68} r={1.5} fill="#94a3b8" /></g>) : [70, 180, 290].map((y) => <Arrow key={y} x1={20} y1={y} x2={440} y2={y} color="#94a3b8" width={1.2} />)}
        <path d={path(Array.from({ length: 200 }, (_, i) => at((i / 199) * 2 * Math.PI * loops)))} fill="none" stroke="#8b5cf6" strokeWidth={2.5} />
        <circle cx={now[0]} cy={now[1]} r={9} fill={sgn > 0 ? "#f43f5e" : "#2b8cff"} stroke="white" strokeWidth={2} /><Label x={now[0]} y={now[1] + 4} anchor="middle" size={12} color="white">{sgn > 0 ? "+" : "−"}</Label>
        {flat && <Arrow x1={now[0]} y1={now[1]} x2={now[0] + (ox - now[0]) * 0.45} y2={now[1] + (oy - now[1]) * 0.45} color="#10b981" />}
        <Label x={14} y={24} size={11} color="var(--muted)">{flat ? "Field points out of the page · green: force" : "Field points right"}</Label>
        <Readout x={W - 190} y={14} rows={[["radius", `${(h.r * 100).toFixed(1)} cm`], ["period", `${(h.T * 1e9).toFixed(0)} ns`], ["pitch", flat ? "0" : `${(h.pitch * 100).toFixed(1)} cm`], ["work by field", "0"]]} />
      </Frame>
    );
  },
};

// ───────────── Double slit ─────────────
const tint = (nm: number) => (nm < 450 ? "#7c3aed" : nm < 490 ? "#2563eb" : nm < 560 ? "#22c55e" : nm < 590 ? "#eab308" : nm < 630 ? "#f97316" : "#ef4444");
export const slitI = (yMm: number, p: Record<string, number>) => {
  const k = (Math.PI * yMm * 1e-3) / (p.lam * 1e-9 * p.D), two = Math.cos(k * p.d * 1e-3) ** 2, x = k * p.a * 1e-3, one = Math.abs(x) < 1e-9 ? 1 : (Math.sin(x) / x) ** 2;
  return two * (p.a > 0 ? one : 1);
};
export const slits: SimDef = {
  key: "slits",
  params: [
    { key: "lam", label: "Wavelength", min: 400, max: 700, step: 10, default: 600, unit: "nm" },
    { key: "d", label: "Gap between slits", min: 0.1, max: 1, step: 0.05, default: 0.3, unit: "mm" },
    { key: "D", label: "Distance to screen", min: 0.5, max: 3, step: 0.1, default: 1.5, unit: "m" },
    { key: "a", label: "Slit width", min: 0, max: 0.1, step: 0.01, default: 0, unit: "mm" },
  ],
  duration: () => Infinity,
  stepState: (s) => ({ t: 0, params: [{ lam: 600, d: 0.3, D: 1.5, a: 0 }, { lam: 450, d: 0.3, D: 1.5, a: 0 }, { lam: 600, d: 0.6, D: 1.5, a: 0 }, { lam: 600, d: 0.3, D: 1.5, a: 0.1 }][s] }),
  render: ({ params: p }) => {
    const beta = (p.lam * 1e-9 * p.D) / (p.d * 1e-3) * 1e3, c = tint(p.lam), half = 12, X = (y: number) => 30 + ((y + half) / (2 * half)) * 580, n = 290;
    return (
      <Frame label="Double slit interference pattern">
        <rect x={30} y={30} width={580} height={80} fill="#020617" rx={4} />
        {Array.from({ length: n }, (_, i) => { const y = -half + ((i + 0.5) / n) * 2 * half; return <rect key={i} x={X(y) - 1.05} y={30} width={2.1} height={80} fill={c} opacity={slitI(y, p)} />; })}
        <line x1={30} y1={310} x2={610} y2={310} className="stroke-slate-400" />
        <path d={path(Array.from({ length: 800 }, (_, i) => { const y = -half + (i / 799) * 2 * half; return [X(y), 310 - slitI(y, p) * 130]; }))} fill="none" stroke={c} strokeWidth={2} />
        {[-10, -5, 0, 5, 10].map((y) => <Label key={y} x={X(y)} y={328} anchor="middle" size={10} color="var(--muted)">{y} mm</Label>)}
        {X(beta) < 600 && <><line x1={X(0)} y1={165} x2={X(beta)} y2={165} stroke="#8b5cf6" strokeWidth={2} /><Label x={(X(0) + X(beta)) / 2} y={158} anchor="middle" size={11} color="#8b5cf6">β</Label></>}
        <Readout x={W - 190} y={124} rows={[["fringe width β", `${beta.toFixed(2)} mm`], ["β = λD/d", ""], ...(p.a > 0 ? [["centre band", `±${((p.lam * 1e-9 * p.D) / (p.a * 1e-3) * 1e3).toFixed(1)} mm`] as [string, string]] : [])]} />
      </Frame>
    );
  },
};
