import "server-only";
import { db } from "./db";

export const ARENA = { questions: 10, seconds: 150, right: 100, wrong: -25 } as const;
export type ArenaQ = { slug: string; prompt: string; tex: boolean; options: string[]; answer: number };

const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/** Ten formulas: half ask for the formula, half ask what a formula is. Wrong options come from the same subject. */
export async function makeDeck(userId: string, subject?: string): Promise<ArenaQ[]> {
  const [all, cards] = await Promise.all([
    db.formula.findMany({ where: { publishStatus: "PUBLISHED" }, select: { slug: true, name: true, expression: true, chapter: { select: { id: true, subject: { select: { slug: true } } } } } }),
    db.reviewCard.findMany({ where: { userId, cardType: "FORMULA" }, select: { itemId: true, lapses: true, dueAt: true } }),
  ]);
  const pool = all.filter((f) => !subject || f.chapter.subject.slug === subject);
  const weak = new Set(cards.filter((c) => c.lapses > 0 || c.dueAt <= new Date()).map((c) => c.itemId));
  // up to four the student has been missing, then anything
  const first = shuffle(pool.filter((f) => weak.has(f.slug))).slice(0, 4);
  const chosen = shuffle([...first, ...shuffle(pool.filter((f) => !first.includes(f))).slice(0, ARENA.questions - first.length)]);
  return chosen.map((f, i) => {
    const near = shuffle(all.filter((o) => o.slug !== f.slug && o.chapter.subject.slug === f.chapter.subject.slug && o.expression !== f.expression && o.name !== f.name)).sort((a, b) => Number(b.chapter.id === f.chapter.id) - Number(a.chapter.id === f.chapter.id));
    const tex = i % 2 === 0, show = (o: { name: string; expression: string }) => (tex ? o.expression : o.name);
    const others: string[] = [];
    for (const o of near) { if (others.length === 3) break; if (!others.includes(show(o))) others.push(show(o)); }
    const options = shuffle([show(f), ...others]);
    return { slug: f.slug, prompt: tex ? f.name : f.expression, tex, options, answer: options.indexOf(show(f)) };
  });
}

/** 100 for each right answer, −25 for a wrong one, and up to 200 for speed once 7 are right. */
export function arenaScore(deck: ArenaQ[], answers: (number | null)[], usedSec: number) {
  const correct = deck.filter((q, i) => answers[i] === q.answer).length;
  const wrong = deck.filter((q, i) => answers[i] !== null && answers[i] !== undefined && answers[i] !== q.answer).length;
  const speed = correct >= 7 ? Math.round(200 * Math.max(0, 1 - usedSec / ARENA.seconds)) : 0;
  return { correct, wrong, score: Math.max(0, correct * ARENA.right + wrong * ARENA.wrong + speed) };
}
