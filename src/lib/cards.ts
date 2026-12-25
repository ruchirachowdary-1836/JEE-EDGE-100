import "server-only";
import { db } from "./db";
import { noteCards } from "./note-cards";

export type CardType = "FORMULA" | "CONCEPT" | "REACTION" | "NOTE";
export type DeckCard = {
  type: CardType; id: string; label: string; front: string; frontSub: string; back: string; subject: string;
  chapterSlug: string; topicSlug: string | null; topicName: string | null; due: boolean; isNew: boolean; mark: "MASTERED" | "REVISION" | null;
};

/** Every published flashcard with this student's state. Pass a chapter to build only its deck. */
export async function allCards(userId: string, chapterSlug?: string): Promise<DeckCard[]> {
  const chapter = { publishStatus: "PUBLISHED" as const, ...(chapterSlug ? { slug: chapterSlug } : {}) };
  const inChapter = { chapter: { select: { slug: true, name: true, subject: { select: { slug: true } } } }, topic: { select: { slug: true, name: true } } };
  const [formulas, concepts, reactions, notes, states] = await Promise.all([
    db.formula.findMany({ where: { publishStatus: "PUBLISHED", chapter }, include: inChapter }),
    db.conceptCard.findMany({ where: { publishStatus: "PUBLISHED", chapter }, include: inChapter }),
    db.namedReaction.findMany({ where: { publishStatus: "PUBLISHED", ...(chapterSlug ? { chapter } : {}) }, include: { chapter: { select: { slug: true, name: true } } } }),
    db.note.findMany({ where: { publishStatus: "PUBLISHED", topic: { publishStatus: "PUBLISHED", chapter } }, select: { sections: true, topic: { select: { slug: true, name: true, order: true, chapter: inChapter.chapter } } }, orderBy: { topic: { order: "asc" } } }),
    db.reviewCard.findMany({ where: { userId } }),
  ]);
  const now = new Date(), state = new Map(states.map((c) => [`${c.cardType}:${c.itemId}`, c]));
  const st = (type: CardType, id: string) => {
    const c = state.get(`${type}:${id}`);
    return { type, id, mark: c?.mark ?? null, isNew: !c, due: c?.mark !== "MASTERED" && (!c || c.dueAt <= now) };
  };
  return [
    ...formulas.map((f): DeckCard => ({ ...st("FORMULA", f.slug), label: "Formula", front: f.name, frontSub: f.topic?.name ?? f.chapter.name, back: `$$${f.expression}$$\n\n**Use when:** ${f.whenToUse}\n\n**Not when:** ${f.whenNotToUse}`, subject: f.chapter.subject.slug, chapterSlug: f.chapter.slug, topicSlug: f.topic?.slug ?? null, topicName: f.topic?.name ?? null })),
    ...concepts.map((c): DeckCard => ({ ...st("CONCEPT", c.id), label: "Concept", front: c.front, frontSub: c.topic?.name ?? c.chapter.name, back: c.back, subject: c.chapter.subject.slug, chapterSlug: c.chapter.slug, topicSlug: c.topic?.slug ?? null, topicName: c.topic?.name ?? null })),
    ...reactions.map((r): DeckCard => ({ ...st("REACTION", r.slug), label: "Reaction", front: r.name, frontSub: `${r.reactant} → ?`, back: `$$${r.equation}$$\n\n**Reagents:** ${r.reagents}\n\n**Product:** ${r.product}\n\n${r.notes}`, subject: "chemistry", chapterSlug: r.chapter?.slug ?? "", topicSlug: null, topicName: null })),
    ...notes.flatMap(({ topic: t, sections }) => noteCards(t.slug, sections as { key: string; body: string }[]).map((c): DeckCard => ({ ...st("NOTE", c.key), label: c.kind, front: c.front, frontSub: t.name, back: c.back, subject: t.chapter.subject.slug, chapterSlug: t.chapter.slug, topicSlug: t.slug, topicName: t.name }))),
  ];
}

export async function cardExists(type: CardType, id: string) {
  if (type === "FORMULA") return !!(await db.formula.findFirst({ where: { slug: id, publishStatus: "PUBLISHED" }, select: { id: true } }));
  if (type === "CONCEPT") return !!(await db.conceptCard.findFirst({ where: { id, publishStatus: "PUBLISHED" }, select: { id: true } }));
  if (type === "REACTION") return !!(await db.namedReaction.findFirst({ where: { slug: id, publishStatus: "PUBLISHED" }, select: { id: true } }));
  const slug = id.split("~")[0];
  const note = await db.note.findFirst({ where: { publishStatus: "PUBLISHED", topic: { slug } }, select: { sections: true } });
  return !!note && noteCards(slug, note.sections as { key: string; body: string }[]).some((c) => c.key === id);
}
