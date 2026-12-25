/** Splits a solution where its author did: blank lines, list items, then sentences that stand on their own. */
export function splitSteps(text: string): string[] {
  const blocks = text.replace(/\r\n/g, "\n").trim().split(/\n\s*\n/).flatMap((b) => {
    const lines = b.trim().split("\n");
    return lines.length > 1 && lines.every((l) => /^\s*(-|\d+\.)\s+/.test(l)) ? lines : [b.trim()];
  });
  if (blocks.length > 1) return blocks;
  // one paragraph: break after ". " only outside $…$ and **…**, and only before a capital or a formula
  const out: string[] = [];
  let from = 0, math = false, bold = false;
  const t = blocks[0] ?? "";
  for (let i = 0; i < t.length; i++) {
    if (t[i] === "$") math = !math;
    else if (t.startsWith("**", i)) { bold = !bold; i++; }
    else if (t[i] === "." && t[i + 1] === " " && !math && !bold && /[A-Z$]/.test(t[i + 2] ?? "") && i - from > 25) { out.push(t.slice(from, i + 1)); from = i + 2; }
  }
  out.push(t.slice(from));
  return out.filter((s) => s.trim());
}
