/**
 * Estimated JEE Main percentile and rank for a full 300-mark paper, on the 2026 scale.
 *
 * Official (NTA press release, 20 April 2026): the number of candidates and the qualifying percentiles for JEE Advanced.
 * Estimated: marks against percentile. NTA publishes no such table, because every shift is scaled separately. The curve below is the
 * middle of 18 shifts of 2026, with the hardest and easiest shift on either side, from post-result studies
 * (rankotalk.in, checked against jeeinfo.in; the two agree within about 3 marks from the 90th to the 99th percentile).
 */
export const CANDIDATES_2026 = 1538468;
export const CUTOFFS_2026: [category: string, percentile: number][] = [
  ["General", 93.4123549], ["Gen-EWS", 82.4164528], ["OBC-NCL", 80.9232583], ["SC", 63.9172792], ["ST", 52.0174712],
];
/** marks, percentile in a middle shift, in the easiest shift, in the hardest shift */
const CURVE: [number, number, number, number][] = [
  [10, 12.53, 6.4, 18.87], [20, 37.91, 28.9, 46.58], [30, 54.66, 44.43, 63.82], [40, 66.05, 55.48, 74.88], [50, 74.03, 63.56, 82.18], [60, 79.77, 69.63, 87.12],
  [70, 84.02, 74.32, 90.56], [80, 86.98, 79.08, 92.31], [90, 89.82, 83.65, 93.99], [100, 92.18, 87.44, 95.39], [110, 93.98, 90.33, 96.45], [120, 95.34, 92.52, 97.25],
  [130, 96.43, 94.26, 97.89], [140, 97.3, 95.67, 98.41], [150, 98.01, 96.8, 98.82], [160, 98.55, 97.67, 99.14], [170, 98.95, 98.31, 99.38], [180, 99.24, 98.78, 99.55],
  [190, 99.45, 99.12, 99.68], [200, 99.61, 99.38, 99.77], [210, 99.73, 99.57, 99.84], [230, 99.88, 99.8, 99.93], [250, 99.95, 99.92, 99.97], [300, 100, 100, 100],
];
export const FLOOR = CURVE[0][0];

const at = (marks: number, col: 1 | 2 | 3) => {
  const m = Math.min(300, Math.max(FLOOR, marks)), k = Math.max(1, CURVE.findIndex((r) => r[0] >= m)), [a, b] = [CURVE[k - 1], CURVE[k]];
  return a[col] + ((b[col] - a[col]) * (m - a[0])) / (b[0] - a[0]);
};
export const rankOf = (percentile: number) => Math.max(1, Math.round(((100 - percentile) / 100) * CANDIDATES_2026));
/** The marks that reach a percentile in a middle shift. */
export function marksFor2026(percentile: number) {
  for (let m = FLOOR; m <= 300; m++) if (at(m, 1) >= percentile - 1e-9) return m;
  return 300;
}
/** Ranks are only as exact as the curve, so they are shown to three figures. */
export const showRank = (n: number) => { const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 2); return (Math.round(n / p) * p).toLocaleString("en-IN"); };

export type Estimate = {
  /** too few marks for the table: the values are upper limits */ low: boolean;
  percentile: string; percentileRange: string; rank: string; rankRange: string;
  cutoffs: { category: string; percentile: string; marks: number; cleared: boolean; short: number }[];
  targets: { percentile: string; marks: number; more: number; rank: string }[];
};
/** Null unless the paper is a full JEE Main paper: 300 marks, 100 for each of the three subjects. */
export function estimate(r: { score: number; max: number; perSubject: Record<string, { max: number }> }): Estimate | null {
  if (r.max !== 300 || !["physics", "chemistry", "mathematics"].every((s) => r.perSubject[s]?.max === 100)) return null;
  const low = r.score < FLOOR, [mid, lo, hi] = [at(r.score, 1), at(r.score, 2), at(r.score, 3)], f = (p: number) => (p === 100 ? "100" : p.toFixed(2));
  return {
    low, percentile: low ? `Below ${f(mid)}` : f(mid), percentileRange: low ? `Hardest shift: below ${f(hi)}` : `Range ${f(lo)} to ${f(hi)}`,
    rank: low ? `After ${showRank(rankOf(mid))}` : showRank(rankOf(mid)), rankRange: low ? `Hardest shift: after ${showRank(rankOf(hi))}` : `Range ${showRank(rankOf(hi))} to ${showRank(rankOf(lo))}`,
    cutoffs: CUTOFFS_2026.map(([category, p]) => { const marks = marksFor2026(p); return { category, percentile: p.toFixed(7), marks, cleared: r.score >= marks, short: Math.max(0, marks - r.score) }; }),
    targets: [90, 95, 97, 98, 99, 99.5, 99.9].map((p) => { const marks = marksFor2026(p); return { percentile: `${p}`, marks, more: Math.max(0, marks - r.score), rank: showRank(rankOf(p)) }; }),
  };
}
export const ESTIMATE_NOTE = "Percentile and rank are estimates on the JEE Main 2026 scale, not an NTA score. NTA compares you only with the students of your own shift, so the real figure depends on that shift.";
export const ESTIMATE_BASIS = "Cutoffs and the 15,38,468 candidates are NTA's figures for 2026. NTA does not publish marks against percentile, so those come from post-result studies of 18 shifts of 2026. The range runs from the easiest to the hardest shift. Rank = (100 - percentile) / 100 x candidates.";
