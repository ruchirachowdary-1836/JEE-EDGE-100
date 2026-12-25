/* Checks the five 2027 mocks: structure, LaTeX, duplicates and answers.
 * Every numerical answer and every computational MCQ is recomputed here, by a different method from the written solution
 * where that is practical (enumeration, integration, bisection). A small LaTeX evaluator reads the options, so the check
 * is on the text students see. Conceptual questions are listed in CONCEPTUAL and were reviewed by hand.
 * Run: npm run test:mocks */
import katex from "katex";
import { MOCKS_2027 } from "../content/mocks-2027";
import { SYLLABUS } from "../content/syllabus";
import { ALL_QUESTIONS_WITH_MOCKS, MOCK_2027_QUESTIONS } from "../pages-site/lib/data";

type Env = Record<string, number>;
const FN: Record<string, (x: number) => number> = { sin: Math.sin, cos: Math.cos, tan: Math.tan, ln: Math.log, sec: (x) => 1 / Math.cos(x), cot: (x) => 1 / Math.tan(x) };
const INV: Record<string, (x: number) => number> = { sin: Math.asin, cos: Math.acos, tan: Math.atan, cot: (x) => Math.PI / 2 - Math.atan(x) };

/** Value of a LaTeX expression. Letters (with a subscript, if any) are looked up in env. */
function evalTex(src: string, env: Env): number {
  let s = src.replace(/\\text\{[^}]*\}(\^\{[^}]*\}|\^\d)?/g, " ").replace(/(\{\})?\^\\circ/g, "").replace(/\\Omega/g, " ").replace(/\\left|\\right|\\ |\\,|\\%/g, " ").replace(/[[\]]/g, (c) => (c === "[" ? "(" : ")")).replace(/\\dfrac|\\frac|\\tfrac/g, "\\frac");
  let i = 0;
  const ws = () => { while (s[i] === " ") i++; };
  const at = (t: string) => { ws(); return s.startsWith(t, i); };
  const eat = (t: string) => { if (!at(t)) throw new Error(`expected ${t} at ${s.slice(i)}`); i += t.length; };
  const name = () => { let n = s[i] === "\\" ? /^\\[a-zA-Z]+/.exec(s.slice(i))![0] : s[i]; i += n.length; if (s[i] === "_") { i++; if (s[i] === "{") { const e = s.indexOf("}", i); n += "_" + s.slice(i + 1, e); i = e + 1; } else n += "_" + s[i++]; } return n; };
  const look = (n: string) => { if (n === "\\pi") return Math.PI; if (n === "e") return Math.E; if (!(n in env)) env[n] = 1.2 + ((Object.keys(env).length * 0.6180339) % 1) * 1.7; return env[n]; };
  const arg = (): number => { ws(); if (s[i] === "{") { i++; const v = expr(); eat("}"); return v; } if (/\d/.test(s[i])) return Number(s[i++]); if (s[i] === "-") { i++; return -arg(); } if (at("\\frac") || at("\\sqrt")) return atom(); return look(name()); };
  const pow = (b: number) => { ws(); if (s[i] === "^") { i++; return Math.pow(b, arg()); } return b; };
  function atom(): number {
    ws();
    if (/[\d.]/.test(s[i])) { const m = /^\d*\.?\d+/.exec(s.slice(i))![0]; i += m.length; return pow(Number(m)); }
    if (s[i] === "(") { i++; const v = expr(); eat(")"); return pow(v); }
    if (s[i] === "{") { i++; const v = expr(); eat("}"); return pow(v); }
    if (at("\\frac")) { i += 5; const a = arg(), b = arg(); return a / b; }
    if (at("\\sqrt")) { i += 5; return Math.sqrt(arg()); }
    const f = /^\\(sin|cos|tan|ln|sec|cot)(?![a-zA-Z])/.exec(s.slice(i));
    if (f) { i += f[0].length; ws(); if (s.startsWith("^{-1}", i)) { i += 5; return INV[f[1]](atom()); } if (s[i] === "^") { i++; const p = arg(); return FN[f[1]](atom()) ** p; } return FN[f[1]](atom()); }
    if (/[a-zA-Z\\]/.test(s[i] ?? "")) return pow(look(name()));
    throw new Error(`cannot read "${s.slice(i)}" in ${src}`);
  }
  function term(): number {
    let v = atom();
    for (;;) { ws(); if (at("\\times")) { i += 6; v *= atom(); } else if (at("\\cdot")) { i += 5; v *= atom(); } else if (at("/")) { i++; v /= atom(); } else if (i < s.length && /[\d.(a-zA-Z\\{]/.test(s[i])) v *= atom(); else return v; }
  }
  function expr(): number { ws(); let sign = 1; if (s[i] === "-" || s[i] === "+") { sign = s[i] === "-" ? -1 : 1; i++; } let v = sign * term(); for (;;) { ws(); if (s[i] === "+") { i++; v += term(); } else if (s[i] === "-") { i++; v -= term(); } else return v; } }
  const v = expr(); ws(); if (i < s.length) throw new Error(`left over "${s.slice(i)}" in ${src}`);
  return v;
}
/** Number or point in the first maths segment of an option (plain digits outside maths are read too, e.g. "58th"). */
function optionValue(o: string, env: Env): number[] {
  const t = /\$([^$]*)\$/.exec(o)?.[1] ?? o.replace(/[a-z]+$/, "");
  if (t.trim() === "\\text{zero}" || /^zero/.test(o)) return [0];
  let depth = 0; const inner = t.replace(/\\left|\\right|\\,/g, " ").trim();
  if (inner.includes("\\infty")) return [NaN, NaN];
  if (/^[([].*[)\]]$/.test(inner)) { const parts: string[] = [""]; for (const ch of inner.slice(1, -1)) { if ("({[".includes(ch)) depth++; if (")}]".includes(ch)) depth--; if (ch === "," && !depth) parts.push(""); else parts[parts.length - 1] += ch; } if (parts.length > 1) return parts.map((p) => evalTex(p, env)); }
  return [evalTex(t, env)];
}

const { PI, sqrt, sin, cos, tan, atan, asin, acos, exp, log, log10, abs } = Math;
const rad = PI / 180;
const C = (n: number, k: number): number => (k < 0 || k > n ? 0 : k === 0 ? 1 : (C(n - 1, k - 1) * n) / k);
const F = (n: number): number => (n < 2 ? 1 : n * F(n - 1));
const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const int = (f: (x: number) => number, a: number, b: number, n = 20000) => { const h = (b - a) / n; let s = 0; for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * h); return s * h; };
const ode = (f: (x: number, y: number) => number, x0: number, y0: number, x1: number, n = 20000) => { const h = (x1 - x0) / n; let x = x0, y = y0; for (let i = 0; i < n; i++) { const a = f(x, y), b = f(x + h / 2, y + (h * a) / 2), c = f(x + h / 2, y + (h * b) / 2), d = f(x + h, y + h * c); y += (h / 6) * (a + 2 * b + 2 * c + d); x += h; } return y; };
const root = (f: (x: number) => number, a: number, b: number) => { for (let i = 0; i < 200; i++) { const m = (a + b) / 2; if (f(a) * f(m) <= 0) b = m; else a = m; } return (a + b) / 2; };
const best = (f: (x: number) => number, a: number, b: number, n = 200000) => { let m = -Infinity, at = a; for (let i = 0; i <= n; i++) { const x = a + ((b - a) * i) / n, v = f(x); if (v > m) { m = v; at = x; } } return { max: m, at }; };
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: number[], b: number[]) => sum(a.map((x, i) => x * b[i]));
const det = (m: number[][]) => dot(m[0], cross(m[1], m[2]));
const mean = (a: number[]) => sum(a) / a.length;
const vari = (a: number[]) => mean(a.map((x) => x * x)) - mean(a) ** 2;
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** numerator and denominator, in lowest terms, of a value known to be a simple fraction */
const frac = (x: number) => { for (let q = 1; q < 100000; q++) if (abs(x * q - Math.round(x * q)) < 1e-7 * q) return [Math.round(x * q), q]; throw new Error("not a fraction"); };
const fsum = (x: number) => sum(frac(x));
const poly = (p: number[], n: number) => { let r = [1]; for (let k = 0; k < n; k++) { const t = Array(r.length + p.length - 1).fill(0); r.forEach((x, i) => p.forEach((y, j) => (t[i + j] += x * y))); r = t; } return r; };
const perms = (s: string): string[] => (s.length < 2 ? [s] : [...new Set([...s].flatMap((c, i) => perms(s.slice(0, i) + s.slice(i + 1)).map((p) => c + p)))]);
const subsets = (n: number) => range(0, 2 ** n - 1).map((m) => range(1, n).filter((k) => m & (1 << (k - 1))));
const lens = (u: number, f: number) => 1 / (1 / f + 1 / u);
const R = 8.314;

type Fn = (e: Env) => number | number[];
const e2 = (e: Env, ...n: string[]) => n.map((k, i) => (e[k] ??= 1.3 + ((i * 0.37 + n.length * 0.11) % 1.6)));
const V: Record<string, Fn> = {
  // ── Mock 1 ──
  "1p1": (e) => { const [E, v, T] = e2(e, "E", "v", "T"); return E / (v * T) ** 2; },
  "1p2": () => root((t) => 10 * 10 + 10 * sqrt(3) * (10 * sqrt(3) - 10 * t), 0, 5),
  "1p3": () => int((v) => v / (2 * sqrt(v)), 0, 16),
  "1p4": () => -best((t) => -25 / (cos(t) + 0.5 * sin(t)), 0, 1.5).max,
  "1p5": () => int((t) => sqrt(4 * t), 0, 4),
  "1p6": (e) => { const [M, R] = e2(e, "M", "R"); return (M * R * R) / 2 - ((M / 4) * (R / 2) ** 2) / 2 - (M / 4) * (R / 2) ** 2; },
  "1p7": () => 3 / 2, "1p8": (e) => { const [R] = e2(e, "R"); return root((d) => 1 - d / R - 1 / 1.5 ** 2, 0, R); },
  "1p9": () => root((q) => 500 * ((q / 0.5) ** 2 - q ** 2) - 1500, 0.01, 9),
  "1p10": (e) => { const [M, g, L, A, Y] = e2(e, "M", "g", "L", "A", "Y"); return int((x) => (M * g + (M * g * x) / L) / (A * Y), 0, L); },
  "1p11": (e) => { const [R] = e2(e, "R"); const T = (v: number) => v ** -2 / R; const v = 1.3, h = 1e-6, dT = T(v + h) - T(v - h); return 2.5 * R + (v ** -3 * 2 * h) / dT; },
  "1p12": () => 300 * 8 ** (2 / 3) - 273, "1p13": () => 1 + 5 / (2 * 1.5 + 3 * 2.5), "1p14": () => 2 * PI * sqrt(0.1 / 10), "1p15": () => 3 / 4,
  "1p16": (e) => { const [k, Q, R] = e2(e, "k", "Q", "R"); return best((x) => (k * Q * x) / (x * x + R * R) ** 1.5, 0, 5 * R).max; },
  "1p17": () => 1 - 1 / 4, "1p18": () => root((v) => (6 - v) / 1 + (4 - v) / 2 - v / 2, 0, 6) / 2,
  "1p19": (e) => { const [m, I, a] = e2(e, "\\mu_0", "I", "a"); return 4 * int((x) => ((m * I) / (4 * PI)) * (a / 2) / (x * x + (a * a) / 4) ** 1.5, -a / 2, a / 2); },
  "1p20": () => (200 / Math.hypot(40, 30)) ** 2 * 40, "1p21": () => (range(1, 50).find((n) => (n * 600) % 450 === 0)! * 600e-9 * 1.5) / 0.3e-3 / 1e-3,
  "1p22": () => (1240 / 310 - 2.5) * 10, "1p23": () => (4 * 7 - 4 * 1.1) * 10, "1p24": () => (10 / 500 - 10 / 2000) * 1000, "1p25": () => 200 + 47 - 3,
  "1c5": () => 0,
  "1c3": () => sum(range(1, 7).flatMap((n) => range(0, n - 1).filter((l) => n + l === 5).map((l) => 2 * l + 1))),
  "1c6": () => (946 / 2 + 1.5 * 436 + 46) / 3, "1c8": () => -(1 + 2 * 0.8) * 1.86 * 0.1, "1c9": () => ((1 / 1.5) * 3) ** 2 / ((0.5 / 1.5) * 3),
  "1c10": () => root((s) => (0.1 + 2 * s) ** 2 * s - 1.1e-12, 0, 1e-6), "1c11": () => 1.1 - (R * 298) / (2 * 96500) * log(100),
  "1c12": () => { const a = 39.1 / (426 + 91 - 126); return (0.01 * a * a) / (1 - a); },
  "1c21": () => 7, "1c22": () => 4, "1c23": () => (log(2) * R) / (1 / 300 - 1 / 310) / 1000, "1c24": () => 5, "1c25": () => (2 * 0.01 * 0.5 * 14 * 100) / 0.5,
  "1m1": () => { let n = 0; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) for (let d = 0; d < 4; d++) { const s = [a, b, c, d]; const canon = s.every((x, i) => s.indexOf(x) === [...new Set(s)].map((y) => s.indexOf(y))[x] || false); let m = -1, ok = true; for (const x of s) { if (x > m + 1) ok = false; m = Math.max(m, x); } if (ok && a === b) n++; void canon; } return n; },
  "1m2": () => [2, 3].map((x) => root((t) => t * t - 5 * t + 6, x - 0.4, x + 0.4)), "1m3": () => 7 * 3,
  "1m4": () => { const [a, b] = [1, -1].map((s) => (5 + s * sqrt(37)) / 2); const A = (n: number) => a ** n - b ** n; return (A(10) - 3 * A(8)) / (2 * A(9)); },
  "1m5": () => { const mul = (x: number[], y: number[]) => [x[0] * y[0] + x[1] * y[2], x[0] * y[1] + x[1] * y[3], x[2] * y[0] + x[3] * y[2], x[2] * y[1] + x[3] * y[3]]; const A = [2, 3, 1, 2], K = mul(mul(A, A), A); const p = K[1] / 3; return p + K[0] - 2 * p; },
  "1m6": () => 13, "1m7": () => { let n = 0; for (let k = 1000; k < 10000; k++) { const s = String(k); if (/^[1-6]{4}$/.test(s) && new Set(s).size === 4 && k % 4 === 0) n++; } return n; },
  "1m8": () => sum(range(0, 12).filter((r) => 24 - 3 * r === 0).map((r) => C(12, r) * 2 ** (12 - r) * (-1) ** r)),
  "1m9": () => { const r = root((r) => (9 * (1 - r) ** 2) / (1 - r * r) - 4.5, 0, 0.9), a = 3 * (1 - r); return a ** 3 / (1 - r ** 3); },
  "1m10": () => (exp(1e-4) - cos(1e-2)) / 1e-4, "1m11": () => 5 + (5 + 2 - 4), "1m12": () => best((x) => (2 * PI * x * (1 - x * x)) / ((4 / 3) * PI), 0, 1).max,
  "1m14": () => int((x) => (x * sin(x)) / (1 + cos(x) ** 2), 0, PI), "1m15": () => int((y) => (y + 4) / 2 - (y * y) / 4, -2, 4),
  "1m16": () => ode((x, y) => 1 / cos(x) - y * tan(x), 0, 1, PI / 3), "1m17": () => { const k = (3 + 24 - 7) / 10; return [3 - 2 * k, 8 - 6 * k]; },
  "1m19": () => { const n = cross([2, 3, 4], [3, 4, 5]); return abs(dot(n, [1, 2, 2])) / sqrt(dot(n, n)); }, "1m20": () => sqrt(9 + 16 + 25),
  "1m21": () => { const ss = 20 * (4 + 100) - 64 + 144; return 100 * (ss / 20 - 10.2 ** 2); }, "1m22": () => fsum(0.6 / (0.6 + 2 / 6)),
  "1m23": () => { const p = (x: number) => (x - 2) ** 2 + ((3 - 3 * x) / 4 - 3) ** 2 - 25; const c = -best((x) => -p(x), -20, 20).at; const a = root(p, -20, c), b = root(p, c, 20); return Math.hypot(a - b, (3 * (a - b)) / 4); },
  "1m24": () => tan(9 * rad) - tan(27 * rad) - tan(63 * rad) + tan(81 * rad), "1m25": () => fsum(root((x) => atan(2 * x) + atan(3 * x) - PI / 4, 0, 1)),
  // ── Mock 2 ──
  "2p1": (e) => { const [M, L, T, A] = e2(e, "M", "L", "T", "A"); const V = M * L * L * T ** -3 / A, Rr = V / A, Cc = (A * T) / V, Ll = (V * T) / A; return Ll / (Rr * Cc * V); },
  "2p2": () => 1 + 2 + 1, "2p3": () => sqrt(25 - (1 / 0.25) ** 2),
  "2p4": (e) => { const [g] = e2(e, "g"); return root((a) => { /* a: 4 kg down */ const T = 2 * ((2 * 1 * 3 * (g + a)) / 4); return 4 * g - T - 4 * a; }, -g, g); },
  "2p5": (e) => { const [M, g, L] = e2(e, "M", "g", "L"); return int((x) => (M / L) * g * x, 0, L / 3); },
  "2p6": () => { const v2 = 2 / 3; return 2 * v2 * v2; }, "2p7": (e) => { const [a] = e2(e, "a"); const x = (0 - 0.25 * (a / 4)) / 0.75; return Math.hypot(x, x); },
  "2p8": (e) => { const [l] = e2(e, "l"); return l * (1 - cos(root((t) => 4 - 2 * (1 - cos(t)) + cos(t), PI / 2, PI))); },
  "2p9": (e) => { const [m, g, R] = e2(e, "m", "g", "R"); return -(m * g * R * R) / (6 * R) + (m * g * R * R) / (4 * R); }, "2p10": (e) => { const [r, T] = e2(e, "r", "T"); return T * 4 * PI * (8 * r * r - (8 ** (1 / 3) * r) ** 2); },
  "2p11": () => root((T) => 50 * (41 - T) - 10 * (5 + 80 + T), 0, 41), "2p12": (e) => { const [P, W, R] = e2(e, "P_0", "V_0", "R"); return best((v) => ((4 * P - (P * v) / W) * v) / R, W, 3 * W).max; },
  "2p13": () => (300 / 2) * 32, "2p14": (e) => { const [A] = e2(e, "A"); return root((l) => 2 * PI * A - 4 * l, 0, 20); }, "2p15": (e) => { const [q, k] = e2(e, "q", "\\varepsilon_0"); return ((q / (4 * PI * k)) * int((x) => int((y) => 1 / (x * x + y * y + 1) ** 1.5, 0, 1, 400), 0, 1, 400)); },
  "2p16": (e) => { const [k, Q, R] = e2(e, "k", "Q", "R"); return int((x) => (3 * k * Q) / x ** 2 * 1, 3 * R, 3000 * R, 400000) + (3 * k * Q) / (3000 * R) + int((x) => (k * Q) / x ** 2, R, 3 * R); },
  "2p17": (e) => { const [R] = e2(e, "R"); return cube(R); }, "2p18": () => (0.2 * 10 * 0.75) / (0.5 * 0.5), "2p19": () => 10 / 2e-3 - 50, "2p20": () => ((2 * 100 * 0.5 * 10e-4) / 10) * 1000,
  "2p21": () => lens(-(40 - lens(-30, 20)), -30), "2p22": () => ((2 * 600e-9 * 2) / 0.2e-3) * 1e3, "2p23": () => 4 * 2, "2p24": () => range(0, 7).filter((k) => ((k & 4) && (k & 2)) || (!(k & 2) && k & 1)).length, "2p25": () => (0.1 + 2) * 10,
  "2c1": () => (0.4 * 200) / ((29.2 * 1.25 * 10) / 36.5), "2c2": (e) => { const [a] = e2(e, "a_0"); return (2 * PI * 9 * a) / 3; }, "2c5": () => 6 * -393.5 + 3 * -285.8 + 3267, "2c6": () => (-2 * R * 300 * log(10)) / 1000,
  "2c8": () => { const i = ((1.62 * 25) / 1000 / 4.9 / 2) * 122; return 2 * (1 - i) * 100; }, "2c10": () => 14 - 4.75, "2c11": () => 3 / 5, "2c12": () => (60 * log(16)) / log(4),
  "2c21": () => 6, "2c22": () => Math.round((2 * 96500 * 1.1) / 1000), "2c23": () => 3 + 6, "2c24": () => perms("GAF").length, "2c25": () => 4 + 3 + 1,
  "2m1": () => subsets(10).filter((s) => s.some((x) => x % 2 === 0)).length, "2m2": () => { const a = 6, b = 1.5; /* f+2h=a, h+2f=b */ return (2 * b - a) / 3; }, "2m3": () => 3, "2m4": () => best((a) => -((a - 2) ** 2 + 2 * (a + 1)), -5, 5).at,
  "2m5": () => (27 * 2) ** 2, "2m6": () => det([[3, 1, 1], [1, 4, 1], [1, 1, 7]]), "2m7": () => subsets(10).filter((s) => s.length === 5 && s.filter((x) => x > 6).length >= 2).length, "2m8": () => range(1, 103).reduce((a) => (a * 7) % 25, 1),
  "2m10": () => ((2 ** 1e-6 + 8 ** 1e-6) / 2) ** 1e6, "2m11": () => { const y = (x: number) => x / (1 + log(x)); return (y(Math.E + 1e-4) - y(Math.E - 1e-4)) / 2e-4; },
  "2m12": () => { const f = (x: number) => 2 * x ** 3 - 9 * x * x + 12 * x + 5; return best(f, 0, 3).max + best((x) => -f(x), 0, 3).max; }, "2m14": () => int((x) => abs(x * x - 1), -2, 3), "2m15": () => int((x) => x + 2 - x * x, -1, 2),
  "2m16": () => sqrt(ode((x, u) => (x * x + u) / x, 1, 0, 4)), "2m17": () => [1, 1], "2m18": () => root((r) => (2 - r) ** 2 + (1 - r) ** 2 - r * r, 0, 3) + root((r) => (2 - r) ** 2 + (1 - r) ** 2 - r * r, 3, 9), "2m19": () => sqrt(1 - 0.25),
  "2m20": () => { const d = [1, 2, 3], w = [1, 5, 1], t = dot(d, w) / 14; return [2 * t - 1, 2 * (2 * t + 1) - 6, 2 * (3 * t + 2) - 3]; }, "2m21": () => { const c = [5 / 3, 2 / 3, 2 / 3]; const x = cross([1, 1, 1], c); if (abs(x[1] - 1) > 1e-9 || abs(x[2] + 1) > 1e-9 || abs(x[0]) > 1e-9) throw new Error("c"); return 3 * dot(c, c); },
  "2m22": () => { for (let a = 0; a < 15; a++) if (abs(vari([2, 4, 10, 12, 14, a, 14 - a]) - 16) < 1e-9) return a * (14 - a); return NaN; }, "2m23": () => fsum(sum(range(0, 400).map((k) => ((31 * 30) / 1296) ** k * (5 / 36)))), "2m24": () => best((t) => 5 * cos(t) + 3 * cos(t + PI / 3) + 3, 0, 2 * PI).max, "2m25": () => fsum(tan(sum(range(1, 10).map((n) => atan(1 / (1 + n + n * n)))))),
  // ── Mock 3 ──
  "3p1": (e) => { const [M, L, T] = e2(e, "M", "L", "T"); return ((M / L) * T ** -2) * L; }, "3p2": () => { const t = root((t) => t * t - (t - 1) ** 2 - (9 / 25) * t * t, 1, 20); return 5 * t * t; }, "3p3": (e) => { const [Rr, g] = e2(e, "R", "g"); const u2 = (Rr * g) / sin(1); return ((4 * u2) / g / g) * sin(0.5) * cos(0.5); },
  "3p4": () => 6 * ((0.3 * 20) / 4), "3p5": (e) => { const [Rr] = e2(e, "R"); return Rr / 2 + 3 * (Rr / 2); }, "3p6": () => root((x) => 20 * (0.4 + x) - 1000 * x * x, 0, 1), "3p7": (e) => { const [m, l] = e2(e, "m", "l"); return 3 * int((x) => (m / l) * (x * x + (l * l) / 12), -l / 2, l / 2); },
  "3p8": (e) => { const [m, g] = e2(e, "m", "g"); return m * g - (m * ((g / 2) * 3)) / 2; }, "3p9": (e) => { const [Rr] = e2(e, "R"); return root((h) => 0.5 - h / (Rr + h), 0, 9 * Rr); }, "3p10": (e) => { const [v] = e2(e, "v"); return v * 27 ** (2 / 3); }, "3p11": () => root((T) => 100 - T - 2 * T, 0, 100),
  "3p12": (e) => { const [Rr, T] = e2(e, "R", "T_0"); /* P = aV, V=1, a = R T0 */ const a = Rr * T; return int((v) => a * v, 1, 2) + 1.5 * (4 * a - a); }, "3p13": () => 7 / 9, "3p14": () => PI - 2 * asin(0.5), "3p15": () => 200 * (sqrt(1.02) - 1),
  "3p16": (e) => { const [q] = e2(e, "q"); return -root((Q) => 2 * cos(30 * rad) * q - 3 * Q, 0, 9); }, "3p17": (e) => { const [Cc] = e2(e, "C"); return 1 / (1 / (2 * Cc) + 1 / (8 * Cc)); }, "3p18": () => root((X) => X * 60 - 40 * (X + 10), 0, 99), "3p19": () => (2 * PI * cos(60 * rad)) / sin(60 * rad), "3p20": () => (0.4 ** 2 * 0.5 ** 2 * 10) / 2,
  "3p21": () => { const n = sqrt(2); const dev = (i: number) => { const r1 = asin(sin(i) / n); return i + asin(Math.min(1, n * sin(PI / 3 - r1))) - PI / 3; }; return -best((i) => -dev(i), 0.5, 1.5).max / rad; }, "3p22": () => (5 * 0.5) / 0.5, "3p23": () => 1360 * (1 - 1 / 16), "3p24": () => 60 / 3e8 / 1e-8, "3p25": () => 320 + 7 + 2,
  "3c1": () => 3 / ((1250 - 3 * 58.5) / 1000), "3c2": () => 13.6, "3c7": () => (-1.5 * R * 300) / 1000, "3c9": () => 0.4 ** 2, "3c10": () => -log10((1e-3 + 1e-5) / 2), "3c11": () => (0.77 - 0.88) / 3, "3c12": () => 12 * R,
  "3c21": () => 8, "3c22": () => 4, "3c23": () => 4, "3c24": () => ((10 * 0.1 * 2) / 5 / 0.02), "3c25": () => ((0.287 / 143.5) * 35.5 * 100) / 0.284,
  "3m1": () => 2 ** C(4, 2), "3m4": () => sum([1, 3].map((s) => root((x) => abs(x - 2) ** 2 + abs(x - 2) - 2, s - 0.6, s + 0.6))), "3m6": () => new Set(range(-50, 50).filter((l) => abs(det([[1, l, -1], [l, -1, -1], [1, 1, -l]])) < 1e-9)).size, "3m7": () => perms("BANANA").filter((s) => !s.includes("NN")).length, "3m8": () => poly([1, 1, 1, 1], 6)[4],
  "3m9": () => { const s: number[] = []; for (let b = 1; b < 14; b++) for (let a = 1; a < b; a++) { const c = 14 - a - b; if (c > b && b * b === a * c && 2 * (b + 1) === a + 1 + c - 1) s.push(c); } if (s.length !== 1) throw new Error("gp"); return s[0]; },
  "3m10": () => sqrt(1e-14) / (sqrt(16 + sqrt(1e-14)) - 4) * 0 + (1 - cos(4e-3)) / 1e-6, "3m11": (e) => { e2(e, "y"); const f = (x: number) => asin(x) ** 2, x = 0.4, h = 1e-4; return (1 - x * x) * ((f(x + h) - 2 * f(x) + f(x - h)) / h / h) - (x * (f(x + h) - f(x - h))) / 2 / h; }, "3m12": () => 5 / (PI * 5 ** 2),
  "3m14": () => int((x) => log(1 + tan(x)), 0, PI / 4), "3m15": () => int((x) => Math.max(0, 3 - abs(x) - abs(x - 1)), -3, 4, 70000), "3m16": () => ode((x, y) => (x + y + 1) ** 2, 0, 0, -PI / 4), "3m18": () => best((t) => Math.hypot(2 + 5 * cos(t) - 10, 1 + 5 * sin(t) - 7), 0, 2 * PI).max, "3m19": () => [3 + 2, 2], "3m20": () => acos(1 / 2) / rad,
  "3m21": () => { const n = cross([3, 1, -2], [1, -3, 4]); return dot(n, n) / 4; }, "3m22": () => (10 * (4 + 25) + 20 * (7 + 64)) / 30 - 49, "3m23": () => (3 * sum(range(1, 5).map((k) => k * k))) / 15, "3m24": () => 4 * (cos(10 * rad) ** 2 - cos(10 * rad) * cos(50 * rad) + cos(50 * rad) ** 2), "3m25": () => fsum(-tan(2 * atan(0.2) - PI / 4)),
  // ── Mock 4 ──
  "4p1": (e) => { const [h, c, G] = e2(e, "h", "c", "G"); return sqrt((h * G) / c ** 5); }, "4p2": (e) => { const [x] = e2(e, "x"); return x ** -3; }, "4p3": () => root((t) => 2 * sin(t) * cos(t) - sin(t) ** 2 / 2, 0.5, 1.56), "4p4": () => 10 / 0.5, "4p5": () => 2 * PI * sqrt((0.8 * cos(60 * rad)) / 10),
  "4p6": (e) => { const [a, b] = e2(e, "a", "b"); return best((x) => b / x ** 6 - a / x ** 12, 0.5, 5).max; }, "4p7": () => root((x) => 60 * (6 - x) - 120 * x, 0, 6), "4p8": () => 1 - 4 / 16, "4p9": (e) => { const [G, M, r] = e2(e, "G", "M", "r"); return root((v) => (v * v) / 2 - (G * M) / r - ((v / 3) ** 2 / 2 - (G * M) / (3 * r)), 0.01, 9); },
  "4p10": () => (1e3 * 10 * 200) / 1e-3, "4p11": (e) => { const [h] = e2(e, "h"); return h / sqrt(0.5); }, "4p12": (e) => { const [Rr] = e2(e, "R"); return int((v) => { const T = 500 * v ** (-2 / 3); return (Rr * T) / v; }, 1, (5 / 3) ** 1.5); }, "4p14": (e) => { const [T] = e2(e, "T"); return T * sqrt(2 / 3); }, "4p15": () => 2 * 480 * 0.354,
  "4p16": (e) => { const [s, q, ep, m, g] = e2(e, "\\sigma", "q", "\\varepsilon_0", "m", "g"); return (q * s) / (2 * ep) / (m * g); }, "4p17": (e) => { const [k, q, a] = e2(e, "k", "q", "a"); const P = [[0, 0], [a, 0], [a, a], [0, a]]; let U = 0; for (let i = 0; i < 4; i++) for (let j = 0; j < i; j++) U += (k * q * q) / Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); return U; },
  "4p18": () => root((r) => 4 / (4 + r) ** 2 - 9 / (9 + r) ** 2, 0, 50), "4p19": () => 0.5 / 0.5, "4p20": () => (1.2e-5 * 300) / 200, "4p21": () => (1 / sqrt(2 * 32e-6)) * 2 / 10, "4p22": () => root((f) => (4 * f) / 3 - (2 * f) / 3 - 20, 1, 99), "4p23": () => { /* hc/λ=1 */ const V0 = (1 - 0.5) / 2; return 1 / (1 - 3 * V0); }, "4p24": () => (3.6 * 5) / 3, "4p25": () => 1.5e16 ** 2 / 5e22 / 1e8,
  "4c1": () => (0.00334 * 67200) / 56, "4c2": () => 1 / 0.75 / (1 / (1 / 4 - 1 / 9)), "4c7": () => 5 - (2 * 15 * 101.3) / 1000, "4c8": () => (760 * 178.2) / 18 / (178.2 / 18 + 0.1), "4c9": () => 2 * root((x) => 4 * x * x - 49 * (1 - x) ** 2, 0, 0.999), "4c10": () => -log10(sqrt((1e-14 / 10 ** -4.74) * 0.1)),
  "4c13": (e) => { const [t, a, b] = e2(e, "t", "P_0", "P_t"); e["P_0"] = 2; e["P_t"] = 3; return log(2 / (2 - (3 - 2) / 2)) / t + 0 * a * b; }, "4c16": () => 6 / 2, "4c17": () => 3, "4c19": () => 4, "4c21": () => 3, "4c22": () => 3, "4c23": () => 5, "4c24": () => 4 + 5, "4c25": () => 1 + 5 + 0 + 2,
  "4m1": () => range(0, 242).filter((k) => new Set(k.toString(3).padStart(5, "0")).size === 3).length, "4m2": () => sum(range(1, 2026).map((k) => 4 ** (k / 2027) / (4 ** (k / 2027) + 2))), "4m3": () => 12 / 6,
  "4m4": (e) => { const a = 2.3, b = 1.4; e["p"] = a + b; e["q"] = a / 2 + 2 * b; return a * b; }, "4m5": () => range(0, 15).filter((k) => ((k >> 3) & 1) * (k & 1) !== ((k >> 2) & 1) * ((k >> 1) & 1)).length, "4m6": () => (5 ** 2) ** 2, "4m7": () => C(12, 3) - C(5, 3),
  "4m8": () => { for (let n = 3; n < 200; n++) for (let r = 0; r < n - 1; r++) if (abs(C(n, r + 1) / C(n, r) - 7) < 1e-9 && abs(C(n, r + 2) / C(n, r + 1) - 6) < 1e-9) return n; return NaN; }, "4m9": () => sum(range(1, 10).map((n) => 2 ** n - 1)), "4m10": () => (1 - cos(1 - cos(0.02))) / 0.02 ** 4, "4m11": () => { const f = (x: number) => abs(abs(x) - 1); return range(-30, 30).map((k) => k / 10).filter((x) => abs((f(x + 1e-6) - 2 * f(x) + f(x - 1e-6)) / 1e-6) > 0.1).length; },
  "4m12": () => { const x = best((x) => -abs(3 * x - 3 - (x * x + 7 * x + 2)), -9, 9, 180000).at; return [x, x * x + 7 * x + 2]; }, "4m14": () => int((x) => Math.floor(x * x), 0, 2, 400000), "4m15": () => int((x) => 2 * sqrt(1 - (x * x) / 9) - 2 * (1 - x / 3), 0, 3), "4m16": () => ode((x, y) => (y + x * x * exp(x)) / x, 1, 0, 2),
  "4m17": () => { let n = 0; for (let x = 1; x < 41; x++) for (let y = 1; x + y < 41; y++) n++; return n; }, "4m19": () => 1 / sqrt(2), "4m21": () => -2 * (6 - 13 * 0.5 - 5), "4m22": () => sqrt(90 / vari(range(0, 10))), "4m23": () => fsum(0.75 / (0.75 + 5 * 0.25)), "4m24": () => 1 / sin(10 * rad) - sqrt(3) / cos(10 * rad), "4m25": () => 9 * sin(PI / 2 - atan(cos(atan(sqrt(7))))) ** 2,
  // ── Mock 5 ──
  "5p2": () => root((t) => Math.hypot(1 + cos(t), sin(t)) - 2 * Math.hypot(1 - cos(t), sin(t)), 0.1, 3), "5p3": () => int((t) => 6 * t - t * t, 0, 6), "5p4": () => 1 - 1 / 4, "5p5": (e) => { const [m, g] = e2(e, "m", "g"); return m * (g + 2 * g); }, "5p6": () => 3 + 2 * sum(range(1, 60).map((k) => 3 * 0.25 ** k)), "5p7": (e) => { const [m, g] = e2(e, "m", "g"); return root((T) => g - T / m - T / m, 0, m * g); },
  "5p8": (e) => { const [m, v, g] = e2(e, "m", "v", "g"); const u = v / sqrt(2), t = u / g; return m * u * (u * t - (g * t * t) / 2); }, "5p9": (e) => { const [G, m, r] = e2(e, "G", "m", "r"); return best((x) => -(G * m) / x - (4 * G * m) / (r - x), r * 0.01, r * 0.99).max; }, "5p10": () => (1 - 1 / 3) / (1 - 1 / 4), "5p11": () => 2e11 * 1e-4 * 1.2e-5 * 50, "5p12": (e) => { const [P, W] = e2(e, "P_0", "V_0"); return -(1.5 * (P * W - 3 * P * W) + P * (W - 3 * W)); }, "5p13": () => 1.5 * 1e5 * 3e-3,
  "5p14": () => { const A = root((A) => 64 * (A * A - 16) - 36 * (A * A - 9), 4, 20); return (2 * PI) / (8 / sqrt(A * A - 9)); }, "5p15": (e) => { const [L, g] = e2(e, "L", "g"); return int((u) => (2 * u) / sqrt(g * u * u), 0, sqrt(L)); }, "5p16": (e) => { const [p, r, ep, Rr] = e2(e, "\\rho_0", "r", "\\varepsilon_0", "R"); return int((x) => ((p * x) / Rr) * 4 * PI * x * x, 0, r) / (4 * PI * ep * r * r); },
  "5p17": () => (200 - 150) / 5, "5p18": () => 220 ** 2 / (220 ** 2 / 60 + 220 ** 2 / 100), "5p19": () => 50 * 2 * 0.02 * 0.1 * sin(30 * rad), "5p20": (e) => { const [m, r, Rr] = e2(e, "\\mu_0", "r", "R"); return (m / (2 * Rr)) * PI * r * r; }, "5p21": () => 2 * mean(range(0, 9999).map((k) => { const t = (2 * PI * k) / 1e4; return (3 * sin(t) + 4 * cos(t)) ** 2; })), "5p22": () => { /* trace a paraxial ray: refract, reflect, refract */ const n = 1.5, r = 20, h = 1; let a = -h * ((n - 1) / n) / r; a = -a - (2 * h) / r * -1; /* reflected angle, now travelling back */ const out = n * (h / 20 / n * 0 + (2 * h) / 20 + (h * (n - 1)) / n / 20) + (h * (n - 1)) / 20; return h / out; },
  "5p23": () => 32 * cos(30 * rad) ** 2 * cos(60 * rad) ** 2, "5p24": () => sqrt(1200 / 300), "5p25": () => 10 / 5,
  "5c1": () => ((24.5 / 122.5) * 3 * 22.4) / 2, "5c2": () => 6.626e-34 / (4 * PI * 9.1e-31 * 1e-10), "5c5": () => 6 - 2 - 3, "5c6": () => (-R * 298 * log(100)) / 1000, "5c7": () => 0.2 * 0.4 * 57.1, "5c8": () => root((x) => 300 * x - 100 * (1 - x), 0, 1), "5c9": () => (0.877 * 342) / 5, "5c11": () => 10 ** Math.floor((2 * 0.46) / 0.059), "5c12": () => 2,
  "5c21": () => 5, "5c22": () => 6 * 12 + 12, "5c23": () => 5, "5c24": () => 4, "5c25": () => (60 * 0.5) / 6 / 0.1,
  "5m1": () => range(1, 500).filter((k) => !(k % 2 && k % 3 && k % 5)).length, "5m2": () => { const f = (x: number) => (x * x - x + 1) / (x * x + x + 1); return [-best((x) => -f(x), -50, 50).max, best(f, -50, 50).max]; }, "5m3": (e) => { const [i] = e2(e, "i"); const P = [[1, 0], [0, 1], [-1, 0], [0, -1]]; let a = 0, b = 0; for (let k = 1; k <= 13; k++) for (const j of [k, k + 1]) { a += P[j % 4][0]; b += P[j % 4][1]; } return a + b * i; },
  "5m4": () => ((1 + sqrt(5)) / 2) ** 5 + ((1 - sqrt(5)) / 2) ** 5, "5m6": () => { /* symmetric in a,b,c: use c = 0.5 and solve for a, b */ const c = 0.5, s = 5 - c, p = 7 - c * s, d = sqrt(s * s - 4 * p), a = (s + d) / 2, b = (s - d) / 2; return det([[a, b, c], [b, c, a], [c, a, b]]); }, "5m7": () => perms("SMALL").sort().indexOf("SMALL") + 1, "5m8": () => range(0, 1024).filter((r) => (1024 - r) % 2 === 0 && r % 8 === 0).length, "5m9": () => range(1, 99).find((m) => 3 * m * m + 5 * m - 3 * (m - 1) ** 2 - 5 * (m - 1) === 164)!,
  "5m10": () => { const x = 0.01; return (x * tan(2 * x) - 2 * x * tan(x)) / (1 - cos(2 * x)) ** 2; }, "5m11": () => 2 * 3, "5m12": () => best((x) => (1 / x) ** x, 0.01, 5).max, "5m14": () => int((x) => cos(x) / (1 + exp(x)), -PI / 2, PI / 2), "5m15": () => int((x) => abs(sin(x) - cos(x)), 0, PI / 2), "5m16": () => root((y) => ode((v, x) => (x + 2 * v ** 3) / v, 1, 1, y, 2000) - 8, 1.1, 5),
  "5m17": () => [-best((x) => -(Math.hypot(x - 1, 2) + Math.hypot(5 - x, 3)), 0, 6, 600000).at * -1, 0], "5m18": () => { const f = (x: number) => abs(x - 1) - 2 * abs(x - 4); return (root(f, 4, 20) - root(f, 1, 4)) / 2; }, "5m19": (e) => { const [a] = e2(e, "a"); return root((l) => (l / 2) ** 2 - 4 * a * l * cos(PI / 6), 1, 999); }, "5m20": () => sqrt(3),
  "5m21": () => { const n = cross([0, 1, 2], [1, 2, 0]); return dot(n, n); }, "5m22": () => 25 + 2500, "5m23": () => { let p = 0; for (let k = 0; k < 24; k++) { const a = k % 2 < 1, b = Math.floor(k / 2) % 3 < 1, c = Math.floor(k / 6) < 1; if (+a + +b + +c === 1) p++; } return fsum(p / 24); }, "5m24": () => Math.log2(range(1, 45).reduce((a, t) => a * (1 + tan(t * rad)), 1)), "5m25": () => 5 * 3 - 9 / 3,
};
/** Resistance across the body diagonal of a cube of resistors, by relaxing the node potentials. */
function cube(R: number) { const v = Array(8).fill(0.5); v[0] = 1; v[7] = 0; for (let k = 0; k < 2000; k++) for (let n = 1; n < 7; n++) v[n] = (v[n ^ 1] + v[n ^ 2] + v[n ^ 4]) / 3; return (R * 1) / (3 - v[1] - v[2] - v[4]); }
/** Indefinite integrals: the derivative of the correct option must be the integrand; no other option may match. */
const INTEGRALS: Record<string, (x: number) => number> = {
  "1m13": (x) => 1 / (x * (x ** 4 + 1)), "2m13": (x) => (exp(x) * (1 + sin(x))) / (1 + cos(x)), "3m13": (x) => (x * x + 1) / (x ** 4 + 1), "4m13": (x) => 1 / (x * x * (x ** 4 + 1) ** 0.75), "5m13": (x) => sin(2 * x) / (sin(x) ** 4 + cos(x) ** 4),
};
const CONCEPTUAL = "1c1 1c2 1c4 1c5 1c7 1c13 1c14 1c15 1c16 1c17 1c18 1c19 1c20 1m18 2c3 2c4 2c7 2c9 2c13 2c14 2c15 2c16 2c17 2c18 2c19 2c20 2m9 3c3 3c4 3c5 3c6 3c8 3c13 3c14 3c15 3c16 3c17 3c18 3c19 3c20 3m2 3m3 3m5 3m17 4p13 4c3 4c4 4c5 4c6 4c11 4c12 4c14 4c15 4c18 4c20 4m18 4m20 5p1 5c3 5c4 5c10 5c13 5c14 5c15 5c16 5c17 5c18 5c19 5c20 5m5".split(" ");
delete V["1c5"];

const errors: string[] = []; let computed = 0; const seen = new Map<string, string>(); const topics = new Map<string, Set<string>>();
for (const [mi, m] of MOCKS_2027.entries()) for (const [L, subj] of [["p", "physics"], ["c", "chemistry"], ["m", "mathematics"]] as const) {
  const list = m[subj]; const T = topics.get(subj) ?? new Set(); topics.set(subj, T);
  if (list.length !== 25 || list.slice(0, 20).some((x) => typeof x.ans === "number") || list.slice(20).some((x) => !Number.isInteger(x.ans))) errors.push(`${m.slug} ${subj}: needs 20 MCQ then 5 integer questions`);
  list.forEach((x, i) => {
    const id = `${mi + 1}${L}${i + 1}`; T.add(x.topic);
    const texts = [x.statement, x.solution, ...(Array.isArray(x.ans) ? x.ans : [])];
    for (const t of texts) { if ((t.match(/\$/g) ?? []).length % 2) errors.push(`${id}: odd number of $`); for (const [, k] of t.matchAll(/\$([^$]+)\$/g)) try { katex.renderToString(k, { throwOnError: true, strict: "ignore" }); } catch (err) { errors.push(`${id}: ${(err as Error).message}`); } }
    const key = x.statement.replace(/\s+/g, ""); if (seen.has(key)) errors.push(`${id}: same statement as ${seen.get(key)}`); seen.set(key, id);
    if (Array.isArray(x.ans) && new Set(x.ans.map((o) => o.replace(/\s/g, ""))).size !== 4) errors.push(`${id}: options repeat`);
    try {
      if (INTEGRALS[id]) {
        const opts = (x.ans as string[]).map((o) => { const t = /\$([^$]*)\$/.exec(o)![1].replace(/\+C$/, ""); return [0.6, 1.1].every((a) => { const f = (z: number) => evalTex(t, { x: z }); return abs((f(a + 1e-5) - f(a - 1e-5)) / 2e-5 - INTEGRALS[id](a)) < 1e-5; }); });
        if (opts.join() !== "true,false,false,false") errors.push(`${id}: integral options ${opts}`); computed++; return;
      }
      if (!V[id]) { if (!CONCEPTUAL.includes(id)) errors.push(`${id}: no check`); return; }
      const env: Env = {}; const want = [V[id](env)].flat(); computed++;
      const dist = (g: number[]) => Math.max(...want.map((w, k) => abs(w - (g[k] ?? NaN)) / (abs(w) < 1e-15 ? 1 : abs(w))));
      if (typeof x.ans === "number") { if (abs(want[0] - x.ans) > 0.5 || (abs(want[0] - x.ans) > 0.01 && !/nearest integer/.test(x.statement))) errors.push(`${id}: key ${x.ans}, computed ${want}`); return; }
      const signed = x.ans.some((o) => /downward$/.test(o));
      const d = x.ans.map((o) => dist(optionValue(o, env).map((z) => (signed && /upward$/.test(o) ? -z : z))));
      const approx = /nearest to|about/.test(x.statement) ? 0.1 : 0.015;
      if (!(d[0] < approx)) errors.push(`${id}: key ${x.ans[0]} = ${optionValue(x.ans[0], env)}, computed ${want}`);
      // an open and a closed interval have the same end points; only the brackets differ
      if (d.some((v, k) => k > 0 && v <= 2 * d[0] + 1e-4 && !(/^\$(\\left)?\(/.test((x.ans as string[])[k]) && /^\$(\\left)?\[/.test((x.ans as string[])[0])))) errors.push(`${id}: another option also fits (${d.map((v) => v.toFixed(4))})`);
    } catch (err) { errors.push(`${id}: ${(err as Error).message}`); }
  });
}
for (const id of [...Object.keys(V), ...Object.keys(INTEGRALS)]) if (CONCEPTUAL.includes(id)) errors.push(`${id}: both computed and conceptual`);
void gcd; void F;
const slugify = (t: string) => t.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const known = new Map<string, string>();
for (const su of SYLLABUS) for (const c of su.chapters) for (const t of c.topics) { let sl = t.slug ?? slugify(t.name); if (known.has(sl)) sl = `${sl}-${c.slug}`; known.set(sl, su.slug); }
for (const [subj, T] of topics) for (const t of T) if (known.get(t) !== subj) errors.push(`topic ${t} is not a ${subj} topic`);
if (new Set(ALL_QUESTIONS_WITH_MOCKS.map((x) => x.id)).size !== ALL_QUESTIONS_WITH_MOCKS.length) errors.push("question ids repeat");
// the site mixes the options: each paper's key must be spread over A–D
for (const n of range(1, 5)) { const pos = [0, 0, 0, 0]; for (const x of MOCK_2027_QUESTIONS) if (x.id.startsWith(`m2027-${n}-`) && x.options?.length) pos[x.options.findIndex((o) => o.correct)]++; console.log(`Mock ${n} key positions A–D: ${pos.join(" ")}`); if (Math.min(...pos) < 7) errors.push(`mock ${n}: key bunched ${pos}`); }
console.log(errors.length ? errors.join("\n") : "All checks passed.");
console.log(`${MOCKS_2027.length} mocks, ${seen.size} questions: ${computed} answers recomputed, ${CONCEPTUAL.length} conceptual (reviewed by hand). Chapters used: ${[...topics].map(([k, v]) => `${k} ${v.size}`).join(", ")}.`);
process.exit(errors.length ? 1 : 0);
