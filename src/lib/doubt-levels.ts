/** The three explanation levels of the doubt solver, and how it says when it is not sure. */
export type DoubtLevel = "BEGINNER" | "MAIN" | "ADVANCED";
export const DOUBT_LEVELS: { key: DoubtLevel; label: string }[] = [{ key: "BEGINNER", label: "Beginner" }, { key: "MAIN", label: "JEE Main" }, { key: "ADVANCED", label: "JEE Advanced" }];
export const LEVEL_PROMPT: Record<DoubtLevel, string> = {
  BEGINNER: "Level: beginner. Assume only Class 10 knowledge. Define each term and symbol the first time you use it, start from an everyday picture where one helps, and do not skip any algebra.",
  MAIN: "Level: JEE Main. Assume the Class 11 and 12 basics. Give the standard method, and point out any safe way to save time.",
  ADVANCED: "Level: JEE Advanced. Assume the standard results. Show how the concepts connect, state every condition under which a step holds, check limiting cases, and mention a second approach when it teaches something.",
};
export const SURE_PROMPT = `End every reply with one extra line in exactly this form: "CONFIDENCE: high" or "CONFIDENCE: low - reason". Use low when the question is unreadable or incomplete, when two routes disagree, when you had to assume something, or when you could not check the result. Never call an answer official or verified.`;

/** Takes the confidence line off the answer. An answer without one is treated as unsure. */
export function readSureness(raw: string): { text: string; sure: boolean; why: string } {
  const m = /(?:^|\n)[ \t]*\**[ \t]*CONFIDENCE[ \t]*:[ \t]*\**[ \t]*(high|medium|low)\b\**[ \t]*[-–—:|.]*[ \t]*([^\n]*)\s*$/i.exec(raw);
  if (!m) return { text: raw.trim(), sure: false, why: "" };
  return { text: raw.slice(0, m.index).trim(), sure: m[1].toLowerCase() === "high", why: m[1].toLowerCase() === "high" ? "" : m[2].replace(/\*+$/, "").trim() };
}
