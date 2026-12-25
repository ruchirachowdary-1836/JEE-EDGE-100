/** A small, safe reader for functions of x typed by students. No eval. */
const FUNCS: Record<string, (x: number) => number> = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, sec: (x) => 1 / Math.cos(x), cosec: (x) => 1 / Math.sin(x), cot: (x) => 1 / Math.tan(x),
  asin: Math.asin, acos: Math.acos, atan: Math.atan, sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp, ln: Math.log, log: Math.log10, floor: Math.floor, sgn: Math.sign,
};
export const FUNCTION_NAMES = Object.keys(FUNCS);
export type Fn = (x: number) => number;

/** Turns "2x^2 - 3sin(x)" into a function, or throws an Error with a message fit to show. */
export function parseFunction(text: string): Fn {
  const src = text.toLowerCase().replace(/\s+/g, "").replace(/[−–]/g, "-").replace(/[×·]/g, "*").replace(/÷/g, "/").replace(/π/g, "pi").replace(/²/g, "^2").replace(/³/g, "^3").replace(/^(y|f\(x\))=/, "");
  if (!src) throw new Error("Type a function of x, such as x^2 - 4.");
  if (src.length > 120) throw new Error("That is too long. Use up to 120 characters.");
  const names = [...FUNCTION_NAMES, "pi"].sort((a, b) => b.length - a.length);
  const tokens: string[] = [];
  for (let i = 0; i < src.length;) {
    const rest = src.slice(i), num = /^(\d+\.?\d*|\.\d+)/.exec(rest), name = names.find((n) => rest.startsWith(n));
    const tok = num?.[0] ?? name ?? (/^[xe+\-*/^()|]/.test(rest) ? rest[0] : "");
    if (!tok) throw new Error(`I do not know "${rest[0]}". Use x, numbers, + − * / ^ and functions like sin(x).`);
    tokens.push(tok); i += tok.length;
  }
  let p = 0, bars = 0;
  const peek = () => tokens[p];
  const starts = (t?: string) => t !== undefined && (/^[\d.]/.test(t) || t === "x" || t === "e" || t === "pi" || t === "(" || t in FUNCS || (t === "|" && bars === 0));
  const sum = (): Fn => { let a = product(); while (peek() === "+" || peek() === "-") { const op = tokens[p++], l = a, r = product(); a = op === "+" ? (x) => l(x) + r(x) : (x) => l(x) - r(x); } return a; };
  const product = (): Fn => {
    let a = signed();
    for (;;) {
      const t = peek(), l = a;
      if (t === "*" || t === "/") { p++; const r = signed(); a = t === "*" ? (x) => l(x) * r(x) : (x) => l(x) / r(x); }
      else if (starts(t)) { const r = power(); a = (x) => l(x) * r(x); } // 2x, 3sin(x), (x+1)(x-1)
      else return a;
    }
  };
  const signed = (): Fn => { if (peek() === "-") { p++; const f = signed(); return (x) => -f(x); } if (peek() === "+") { p++; return signed(); } return power(); };
  const power = (): Fn => { const b = atom(); if (peek() !== "^") return b; p++; const e = signed(); return (x) => { const u = b(x), v = e(x), third = 1 / v; return u < 0 && !Number.isInteger(v) && Math.abs(third - Math.round(third)) < 1e-9 && Math.round(third) % 2 ? -Math.pow(-u, v) : Math.pow(u, v); }; };
  const close = (what: string) => { if (tokens[p++] !== what) throw new Error("A bracket is not closed."); };
  const atom = (): Fn => {
    const t = tokens[p++];
    if (t === undefined) throw new Error("The function stops too early.");
    if (/^[\d.]/.test(t)) { const n = Number(t); return () => n; }
    if (t === "x") return (x) => x;
    if (t === "e") return () => Math.E;
    if (t === "pi") return () => Math.PI;
    if (t === "(") { const keep = bars; bars = 0; const f = sum(); close(")"); bars = keep; return f; }
    if (t === "|") { bars++; const f = sum(); close("|"); bars--; return (x) => Math.abs(f(x)); }
    if (t in FUNCS) { const g = FUNCS[t]; if (peek() !== "(") throw new Error(`Put brackets after ${t}, like ${t}(x).`); p++; const keep = bars; bars = 0; const f = sum(); close(")"); bars = keep; return (x) => g(f(x)); }
    throw new Error(`"${t}" is in the wrong place.`);
  };
  const f = sum();
  if (p < tokens.length) throw new Error(tokens[p] === ")" ? "There is one bracket too many." : `"${tokens[p]}" is in the wrong place.`);
  return f;
}

export const slope = (f: Fn): Fn => (x) => (f(x + 1e-5) - f(x - 1e-5)) / 2e-5;

/** Simpson's rule; null when the function is not defined, or shoots off, inside the range. */
export function area(f: Fn, a: number, b: number): number | null {
  if (a === b) return 0;
  const run = (n: number) => { const h = (b - a) / n; let s = 0; for (let i = 0; i <= n; i++) s += f(a + i * h) * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2); return (s * h) / 3; };
  const one = run(2002), two = run(4006);
  return Number.isFinite(one) && Number.isFinite(two) && Math.abs(one - two) <= 1e-3 * Math.max(1, Math.abs(two)) ? two : null;
}

/** Places where the graph crosses the x-axis between a and b, by looking for a change of sign. */
export function roots(f: Fn, a: number, b: number): number[] {
  const out: number[] = [], n = 1201, h = (b - a) / n;
  const add = (x: number) => { if (!out.some((r) => Math.abs(r - x) < 1e-4)) out.push(Math.abs(x) < 1e-9 ? 0 : x); };
  for (let i = 0; i < n; i++) {
    let l = a + i * h, r = l + h; const fl = f(l), fr = f(r);
    if (fl === 0) add(l);
    if (fr === 0) add(r);
    if (!(fl * fr < 0)) continue;
    let sign = fl;
    for (let k = 0; k < 60; k++) { const m = (l + r) / 2, v = f(m); if (v === 0) { l = r = m; break; } if (sign * v < 0) r = m; else { l = m; sign = v; } }
    if (Math.abs(f((l + r) / 2)) < 1e-6) add((l + r) / 2); // a jump such as 1/x changes sign without crossing
  }
  return out;
}
