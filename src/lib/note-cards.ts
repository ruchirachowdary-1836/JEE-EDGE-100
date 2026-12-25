/** Turns the notes students already read into recall cards: definitions, labelled formulas and common misconceptions. */
export type NoteCard = { key: string; kind: "Definition" | "Formula" | "True or false"; front: string; back: string };
type Section = { key: string; body: string };

/** FNV-1a: a card keeps its id, and the student's history with it, until its own line is edited. */
function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(36);
}

export function noteCards(topicSlug: string, sections: Section[]): NoteCard[] {
  const out: NoteCard[] = [], seen = new Set<string>();
  const add = (section: string, line: string, kind: NoteCard["kind"], front: string, back: string) => {
    const key = `${topicSlug}~${section}~${hash(line)}`;
    if (!seen.has(key)) { seen.add(key); out.push({ key, kind, front, back }); }
  };
  const lines = (k: string) => (sections.find((s) => s.key === k)?.body ?? "").split("\n").map((l) => l.trim()).filter((l) => l.startsWith("- ")).map((l) => l.slice(2).trim());
  for (const l of lines("definitions")) {
    const m = /^\*\*([^*]+?):?\*\*/.exec(l);
    // a bare term with nothing after it is not a card
    if (m && l.length > m[0].length + 8) add("definitions", l, "Definition", m[1], l);
  }
  for (const l of lines("formulas")) {
    const m = /^([^$:]{3,60}):\s+(.{4,})$/.exec(l);
    if (m) add("formulas", l, "Formula", m[1], m[2]);
  }
  for (const l of lines("misconceptions")) {
    const m = /^["“](.+?)["”]\s+(.{4,})$/.exec(l);
    if (m) add("misconceptions", l, "True or false", `True or false? “${m[1]}”`, `**False.** ${m[2]}`);
  }
  return out;
}
