import test from "node:test";
import assert from "node:assert/strict";
import * as React from "react";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SIMS } from "../src/components/studio/registry";
import { SIM_KEYS } from "../src/lib/sim-keys";
import { ANIMATIONS } from "../content/animations";
import { LABS } from "../src/lib/labs";
import { slide, verticalCircle, collide, twoResistors, helix, orbitAt } from "../src/components/studio/sims-physics-2";
import { equilibriumRun, lineCircle, vecs } from "../src/components/studio/sims-more";
import { area, parseFunction, roots, slope } from "../src/lib/expression";

(globalThis as { React?: unknown }).React = React; // the simulations are compiled with the classic JSX runtime here

const near = (a: number, b: number, tol = 1e-3) => assert.ok(Math.abs(a - b) <= tol, `${a} is not close to ${b}`);

test("every lesson has a simulation, and every simulation draws without broken numbers", () => {
  assert.deepEqual([...SIM_KEYS].sort(), Object.keys(SIMS).sort());
  assert.deepEqual(ANIMATIONS.map((a) => a.key).sort(), [...SIM_KEYS].sort());
  for (const [subject, lab] of Object.entries(LABS)) for (const k of lab.areas.flatMap((a) => a.keys)) assert.equal(ANIMATIONS.find((a) => a.key === k)?.subject, subject, k);
  for (const a of ANIMATIONS) {
    const s = SIMS[a.key], start = Object.fromEntries(s.params.map((p) => [p.key, p.default]));
    const draw = (t: number, step: number | null, params: Record<string, number>) => {
      const html = renderToStaticMarkup(s.render({ t, step, params, duration: s.duration(params) }) as ReactElement);
      assert.ok(!/NaN|undefined/.test(html), `${a.key} at t=${t} with ${JSON.stringify(params)}`);
    };
    for (const pick of ["default", "min", "max"] as const) for (const t of [0, 0.5, 3]) draw(t, null, Object.fromEntries(s.params.map((p) => [p.key, p[pick]])));
    a.steps.forEach((_, i) => { const at = s.stepState?.(i, start) ?? { t: 1, params: {} }; assert.ok(Number.isFinite(at.t), `${a.key} step ${i + 1}`); draw(at.t, i, { ...start, ...at.params }); });
    assert.match(a.jee, /Example/, a.key);
  }
});

test("the simulations follow the physics", () => {
  assert.equal(slide({ m: 2, angle: 20, mu: 0.5, F: 0 }).still, true);
  near(slide({ m: 2, angle: 45, mu: 0.75, F: 0 }).a, 10 * Math.SQRT1_2 * 0.25);
  assert.ok(slide({ m: 2, angle: 30, mu: 0.3, F: 20 }).a < 0);
  // energy on the string, and the 5gL rule for a full circle
  const s = verticalCircle(2.3, 0.4); near((s.v * s.v) / 2 + 10 * s.y, (2.3 ** 2 * 10) / 2 - 10, 0.02);
  const slack = (k: number) => Array.from({ length: 200 }, (_, i) => verticalCircle(k, i * 0.01)).some((x) => x.slack);
  assert.equal(slack(Math.sqrt(5) + 0.02), false); assert.equal(slack(Math.sqrt(5) - 0.05), true); assert.equal(slack(1.4), false);
  const c = collide(2, 3, 6, -1, 0.5); near(2 * c.v1 + 3 * c.v2, 9); near(c.v2 - c.v1, 3.5);
  assert.equal(collide(1, 1, 1, 3, 1).hit, false);
  const r = twoResistors({ join: 1, E: 12, r: 0, R1: 4, R2: 12 }); near(r.I, 4); near(r.I1, 3); near(r.I2, 1);
  near(helix(2, 0.3, 90).r, 0.0696, 1e-4);
  const o = orbitAt(1.2, 3); near(o.x * o.vy - o.y * o.vx, 1.2); near((o.vx ** 2 + o.vy ** 2) / 2 - 1 / Math.hypot(o.x, o.y), 0.72 - 1);
  const e = equilibriumRun(1, 0).out.at(-1)!; near((e.B * e.B) / e.A, 1, 0.01); near(e.A + e.B / 2, 1.6);
  near(lineCircle({ h: 0, k: 0, r: 3, m: 0.75, c: 3.75 }).d, 3); assert.equal(lineCircle({ h: 0, k: 0, r: 3, m: 0.75, c: 3.75 }).xs.length, 1);
  assert.equal(vecs({ ax: 1, ay: 2, bx: 4, by: 1 }).cross, -7);
});

test("the function plotter reads what students type", () => {
  const at = (t: string, x: number) => parseFunction(t)(x);
  near(at("2x^2-3sin(x)", 1), 2 - 3 * Math.sin(1)); assert.equal(at("-x^2", 3), -9); assert.equal(at("|x-1|+|x+2|", 0), 3);
  near(at("x e^(-x)", 1), 1 / Math.E); assert.equal(at("(x+1)(x-1)", 3), 8); assert.equal(at("2^3^2", 0), 512); near(at("x^(1/3)", -8), -2);
  assert.equal(at("2|x|", -3), 6); assert.equal(at("y = x²", 4), 16);
  for (const bad of ["", "sin x", "(x", "x)", "2+", "y", "alert(1)", "x..constructor"]) assert.throws(() => parseFunction(bad), Error, bad);
  const r = roots(parseFunction("x^3-3x"), -5, 5); assert.equal(r.length, 3); near(r[2], Math.sqrt(3));
  assert.deepEqual(roots(parseFunction("1/x"), -5, 5), []);
  near(area(parseFunction("x^2"), 0, 1)!, 1 / 3); assert.equal(area(parseFunction("1/x"), -1, 1), null); assert.equal(area(parseFunction("ln(x)"), -1, 1), null);
  near(slope(parseFunction("x^3-3x"))(2), 9);
});
