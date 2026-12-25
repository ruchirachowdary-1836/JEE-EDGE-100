import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { ask, HOUSE_STYLE } from "@/lib/ai";
import { cut, DOC_KINDS, type DocKind } from "@/lib/smart-notes";
import { readPicture } from "@/lib/picture";

const kinds = Object.keys(DOC_KINDS) as [DocKind, ...DocKind[]];
const schema = z.object({
  title: z.string().trim().min(2, "Give your notes a title").max(120), kind: z.enum(kinds), useAi: z.boolean(),
  text: z.string().trim().max(40_000, "Use up to 40,000 characters at a time.").default(""), topic: z.string().max(120).optional(), image: z.string().max(4_200_000).optional(),
  /** text to keep as it is, such as a doubt answer */
  keep: z.boolean().default(false),
});
const HOW: Record<DocKind, string> = {
  REVISION: "one-page revision notes: short bullets under **bold** headings",
  CONCEPTS: "the most important concepts, each as a bullet with a one-sentence explanation",
  FORMULAS: "a formula sheet: each formula in $$...$$ with the meaning and unit of every symbol, and when it applies",
  CARDS: "10 to 20 flashcards, each written exactly as a line starting 'Q: ' and then a line starting 'A: ', with a blank line between cards and nothing else",
  MINDMAP: "a mind map as a nested bullet list: '- ' for main branches and '  - ' (two spaces) for what hangs from them, two levels only, short phrases, nothing else",
  QUIZ: "10 quick recall questions, each written exactly as a line starting 'Q: ' and then a line starting 'A: ', with a blank line between them and nothing else",
};

export const POST = handler(async (req) => {
  const user = await apiUser();
  const input = await body(req, schema);
  if (await db.studyDoc.count({ where: { userId: user.id } }) >= 200) throw new HttpError(400, "You have 200 saved notes. Delete some first.");
  let text = input.text;
  if (input.topic) {
    const note = await db.note.findFirst({ where: { topic: { slug: input.topic }, publishStatus: "PUBLISHED" }, select: { sections: true } });
    if (!note) throw new HttpError(404, "That topic has no published notes.");
    text = (note.sections as { title: string; body: string }[]).map((s) => `## ${s.title}\n${s.body}`).join("\n\n").slice(0, 40_000);
  }
  if (!input.image && text.length < 40) throw new HttpError(400, "Add at least a few lines of text, or pick a topic.");
  if (input.image && !input.useAi) throw new HttpError(400, "Reading a photo needs AI help.");
  let made: string;
  if (input.keep) made = text;
  else if (input.useAi) made = (await ask({ userId: user.id, kind: `notes:${input.kind}`, effort: "low", system: `You turn study material into ${HOW[input.kind]}. Use only what the material says. If a statement in it is wrong, leave it out and say so in a last line starting "Check: ". Do not add facts of your own.\n\n${HOUSE_STYLE}`, turns: [{ role: "user", image: input.image ? readPicture(input.image) : undefined, text: `<notes>\n${text || "See the photo."}\n</notes>` }] })).text;
  else made = cut(text, input.kind);
  if (made.trim().length < 10) throw new HttpError(422, `No ${DOC_KINDS[input.kind].toLowerCase()} could be made from this text. ${input.kind === "FORMULAS" ? "It has no lines that look like formulas." : "Try text with headings, definitions or formulas."}`);
  const doc = await db.studyDoc.create({ data: { userId: user.id, title: input.title, kind: input.kind, body: made, madeBy: input.useAi ? "AI" : "RULES" } });
  return { id: doc.id };
});
