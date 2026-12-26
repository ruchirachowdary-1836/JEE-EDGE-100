/** How well a formula is known, from recall rounds alone. */
export type FormulaLevel = "NEW" | "LEARNING" | "KNOWN" | "MASTERED";
export const FORMULA_LEVEL: Record<FormulaLevel, { label: string; rule: string; cls: string }> = {
  NEW: { label: "Not tested", rule: "No recall answer yet.", cls: "bg-[var(--surface-2)]" },
  LEARNING: { label: "Learning", rule: "The last recall was wrong, or only one was right.", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  KNOWN: { label: "Known", rule: "Recalled twice in a row.", cls: "bg-electric-500/15 text-electric-700 dark:text-electric-300" },
  MASTERED: { label: "Mastered", rule: "Recalled four times in a row.", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
};
export const formulaLevel = (m?: { run: number; total: number } | null): FormulaLevel => (!m?.total ? "NEW" : m.run >= 4 ? "MASTERED" : m.run >= 2 ? "KNOWN" : "LEARNING");
