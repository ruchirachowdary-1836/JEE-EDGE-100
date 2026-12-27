/** The DPP and weekly test timetable: two DPPs every Tuesday, Thursday and Saturday, and a weekly test every Sunday at 6 pm. */
export const FIRST_DAY = "2026-12-26", LAST_DAY = "2027-05-31";
export type Slot = { id: string; day: string; series: "DPP" | "WEEKLY"; scope: "11" | "12" | "ALL"; title: string; about: string; minutes: number; opens: Date; closes: Date; ranked: boolean; each: { mcq: number; numerical: number } };

const DAY = 86400_000;
const at = (day: string, time = "00:00") => new Date(`${day}T${time}:00+05:30`);
const label = (day: string) => at(day, "12:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export function slotsFor(day: string): Slot[] {
  const week = new Date(`${day}T00:00:00Z`).getUTCDay(), midnight = new Date(at(day).getTime() + DAY);
  if ([2, 4, 6].includes(week)) return ([[1, "11"], [2, "12"]] as const).map(([n, scope]) => ({
    id: `dpp-${day}-${n}`, day, series: "DPP", scope, title: `DPP ${n}, ${label(day)}`, about: `Daily practice problems from Class ${scope} chapters: 4 questions each in Physics, Chemistry and Mathematics.`,
    minutes: 30, opens: at(day, "06:00"), closes: midnight, ranked: false, each: { mcq: 3, numerical: 1 },
  }));
  if (week === 0) return [{
    id: `sunday-${day}`, day, series: "WEEKLY", scope: "ALL", title: `Weekly test, ${label(day)}`, about: "Thirty questions in JEE Main style from the whole syllabus. Start between 6 pm and 10 pm. Answers and ranks appear at 10 pm.",
    minutes: 75, opens: at(day, "18:00"), closes: at(day, "22:00"), ranked: true, each: { mcq: 8, numerical: 2 },
  }];
  return [];
}
export function allSlots(from = FIRST_DAY, to = LAST_DAY): Slot[] {
  const out: Slot[] = [];
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += DAY) out.push(...slotsFor(new Date(t).toISOString().slice(0, 10)));
  return out;
}
export const isScheduled = (id: string) => /^(dpp|sunday)-\d{4}-\d{2}-\d{2}/.test(id);
export const slotOf = (id: string) => (isScheduled(id) ? slotsFor(id.match(/\d{4}-\d{2}-\d{2}/)![0]).find((s) => s.id === id) ?? null : null);

export type Candidate = { id: string; chapterId: string };
/** Takes the questions that have waited longest since a paper last used them, from different chapters where it can. `key` settles ties. */
export function pickRested<T extends Candidate>(pool: T[], n: number, lastUsed: Map<string, number>, order: (list: T[]) => T[], chapters = new Set<string>()): T[] {
  const list = order(pool).sort((a, b) => (lastUsed.get(a.id) ?? 0) - (lastUsed.get(b.id) ?? 0));
  const out: T[] = [];
  for (const q of list) { if (out.length === n) break; if (!chapters.has(q.chapterId)) { out.push(q); chapters.add(q.chapterId); } }
  for (const q of list) { if (out.length === n) break; if (!out.includes(q)) out.push(q); }
  return out;
}
export type SlotState = "OPEN" | "SCHEDULED" | "HOLD" | "CLOSED";
export const stateOf = (m: { publishStatus: string; opensAt: Date | null; closesAt: Date | null }, now = new Date()): SlotState =>
  m.closesAt && m.closesAt <= now ? "CLOSED" : m.publishStatus !== "PUBLISHED" ? "HOLD" : m.opensAt && m.opensAt > now ? "SCHEDULED" : "OPEN";
/** A test with a closing time is taken once while it is open. It opens again this long after it closes, for practice only. */
export const PRACTICE_AFTER_MS = 24 * 3600_000;
export const practiceFrom = (closesAt: Date) => new Date(closesAt.getTime() + PRACTICE_AFTER_MS);
/** Why a new attempt cannot start now, or null when it can. `tried`: the student has an attempt already. */
export function startBlock(m: { opensAt: Date | null; closesAt: Date | null }, tried: boolean, now = new Date()): string | null {
  if (m.opensAt && m.opensAt > now) return "This test has not opened yet.";
  if (!m.closesAt || practiceFrom(m.closesAt) <= now || (m.closesAt > now && !tried)) return null;
  return `${m.closesAt > now ? "You have taken this test." : "This test has closed."} It opens again for practice on ${when(practiceFrom(m.closesAt))}.`;
}
export const when = (d: Date) => d.toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** Chapters by school year. A chapter taught in both years is in both lists. */
export const CLASS_CHAPTERS: Record<"11" | "12", string[]> = {
  "11": ["units-and-measurements", "kinematics", "laws-of-motion", "work-energy-power", "rotational-motion", "gravitation", "properties-of-solids-and-liquids", "thermodynamics", "kinetic-theory-of-gases", "oscillations-and-waves", "experimental-skills",
    "basic-concepts", "atomic-structure", "chemical-bonding", "chemical-thermodynamics", "equilibrium", "periodicity", "purification-characterisation", "basic-principles-organic", "hydrocarbons",
    "sets-relations-functions", "complex-quadratic", "permutations-combinations", "binomial-theorem", "sequences-series", "coordinate-geometry", "statistics-probability", "trigonometry"],
  "12": ["electrostatics", "current-electricity", "magnetic-effects-and-magnetism", "emi-and-ac", "electromagnetic-waves", "optics", "dual-nature", "atoms-and-nuclei", "electronic-devices", "experimental-skills",
    "solutions", "redox-electrochemistry", "chemical-kinetics", "p-block", "d-f-block", "coordination-compounds", "haloalkanes-haloarenes", "oxygen-compounds", "nitrogen-compounds", "biomolecules", "practical-chemistry",
    "sets-relations-functions", "matrices-determinants", "limits-continuity-differentiability", "integral-calculus", "differential-equations", "three-d-geometry", "vector-algebra", "statistics-probability", "trigonometry"],
};
