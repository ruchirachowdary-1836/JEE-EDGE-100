/** Works out what probably went wrong from the answer itself. It says "probably" because an answer cannot prove a reason. */
export type Diagnosis = { kind: string; category: "CONCEPTUAL" | "FORMULA_SELECTION" | "CALCULATION" | "INTERPRETATION" | "TIME_MANAGEMENT" | "GUESSING"; why: string; fix: string };

type Input = {
  type: string; answer: number | null; given: number | null;
  /** the note written for the wrong option the student chose, if any */
  optionNote: string; sec: number; target: number; occurrences: number;
};

const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 0.006);
const FACTORS: [number, string, string, Diagnosis["category"]][] = [
  [2, "a factor of 2", "Look for a missing or extra ½, a diameter used as a radius, or a distance counted twice.", "FORMULA_SELECTION"],
  [4, "a factor of 4", "A radius and a diameter may be mixed up inside a square, or ½ was squared.", "FORMULA_SELECTION"],
  [Math.PI, "a factor of π", "Check whether the formula needs π, and whether an angle is in degrees or radians.", "FORMULA_SELECTION"],
  [2 * Math.PI, "a factor of 2π", "Frequency and angular frequency may be mixed up: ω = 2πf.", "FORMULA_SELECTION"],
  [3.6, "a factor of 3.6", "Speeds in km/h must be divided by 3.6 to get m/s.", "CALCULATION"],
  [60, "a factor of 60", "Check minutes against seconds.", "CALCULATION"],
  [3600, "a factor of 3600", "Check hours against seconds.", "CALCULATION"],
  [Math.SQRT2, "a factor of √2", "Check peak against rms values, or a component against the whole vector.", "FORMULA_SELECTION"],
];
const WORDS: [RegExp, string, Diagnosis["category"], string][] = [
  [/\bsign\b|minus|negative|opposite direction/i, "Sign error", "CALCULATION", "Write the sign convention next to the diagram before you put in numbers."],
  [/\bunit|convert|\bcm\b.*\bm\b|kelvin|celsius|°c/i, "Unit error", "CALCULATION", "Change every quantity to SI units in the first line."],
  [/forget|forgets|forgot|missing|missed|leaves out|ignor|omits|half|factor/i, "Calculation or missed factor", "CALCULATION", "Compare your working with the solution line by line and find the first line that differs."],
  [/assum|treat|only (true|valid|holds)|not constant|does not apply|valid only/i, "Wrong assumption", "CONCEPTUAL", "Write down the condition under which the formula holds, then check it against the question."],
  [/confus|swap|mix|instead of|rather than|formula|uses/i, "Formula mix-up", "FORMULA_SELECTION", "Write the two formulas side by side and say when each one is used."],
  [/ask|question|reads|misread|find.*not/i, "Misread question", "INTERPRETATION", "Underline what the question asks for and check your last line against it."],
];

export function diagnose(x: Input): Diagnosis[] {
  const out: Diagnosis[] = [];
  const add = (d: Diagnosis) => { if (!out.some((o) => o.kind === d.kind)) out.push(d); };
  if (x.type === "NUMERICAL" && x.answer !== null && x.given !== null) {
    const a = x.answer, g = x.given;
    if (a !== 0 && near(g, -a)) add({ kind: "Sign error", category: "CALCULATION", why: "Your number is right but its sign is opposite.", fix: "Write the sign convention next to the diagram before you put in numbers." });
    else if (a !== 0 && g !== 0) {
      const r = Math.abs(g / a), p = Math.log10(r);
      if (Math.abs(p - Math.round(p)) < 0.003 && Math.round(p) !== 0) add({ kind: "Unit error", category: "CALCULATION", why: `Your answer is ${r > 1 ? "too large" : "too small"} by exactly 10 to the power ${Math.abs(Math.round(p))}.`, fix: "Change every quantity to SI units in the first line, and check the unit the question asks for." });
      else {
        const f = FACTORS.find(([k]) => near(r, k) || near(r, 1 / k));
        if (f) add({ kind: f[3] === "CALCULATION" ? "Unit error" : "Formula mix-up", category: f[3], why: `Your answer differs from the right one by ${f[1]}.`, fix: f[2] });
        else if (near(g, 1 / a)) add({ kind: "Formula mix-up", category: "FORMULA_SELECTION", why: "Your answer is the right one turned upside down.", fix: "Check which quantity is divided by which." });
        else if (Math.abs(g - a) <= Math.abs(a) * 0.05) add({ kind: "Calculation error", category: "CALCULATION", why: "Your answer is within 5% of the right one, so the method was probably fine.", fix: "Keep more digits until the last step and round once." });
      }
    }
  }
  if (x.optionNote) {
    const w = WORDS.find(([re]) => re.test(x.optionNote));
    if (w) add({ kind: w[1], category: w[2], why: x.optionNote, fix: w[3] });
    else add({ kind: "Conceptual error", category: "CONCEPTUAL", why: x.optionNote, fix: "Read the concept section of the notes, then solve this question again without looking." });
  }
  if (x.target > 0 && x.sec > 0) {
    if (x.sec < x.target * 0.2) add({ kind: "Rushed answer", category: "GUESSING", why: `You answered in ${x.sec} seconds. This question usually needs about ${x.target}.`, fix: "Leave a question blank unless you can rule out at least two options." });
    else if (x.sec > x.target * 2) add({ kind: "Too much time", category: "TIME_MANAGEMENT", why: `You spent ${Math.round(x.sec / 60)} minutes on a question that usually needs ${Math.max(1, Math.round(x.target / 60))}.`, fix: "Set a limit: after twice the usual time, mark it and move on." });
  }
  if (x.occurrences >= 3 && !out.some((o) => o.category === "CONCEPTUAL")) add({ kind: "Conceptual error", category: "CONCEPTUAL", why: `You have missed this question ${x.occurrences} times.`, fix: "Go back to the notes for this topic before you try it again." });
  if (!out.length) add({ kind: "Conceptual error", category: "CONCEPTUAL", why: "Nothing in the answer points to a slip, so the idea itself may be the problem.", fix: "Read the solution, close it, and write the first two steps from memory." });
  return out;
}
