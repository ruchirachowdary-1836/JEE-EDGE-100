import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { HttpError } from "./auth";
import { getSettings } from "./config";
import { pickSeeded } from "./pick";
import { allSlots, CLASS_CHAPTERS, isScheduled, pickRested, slotOf, type Slot } from "./timetable-plan";

export const SCHEDULED = { OR: [{ id: { startsWith: "dpp-" } }, { id: { startsWith: "sunday-" } }] } satisfies Prisma.MockExamWhereInput;
const SUBJECTS = ["physics", "chemistry", "mathematics"] as const, TYPES = ["MCQ", "NUMERICAL"] as const;
/** Papers get their questions this long before they open, so questions added to the bank later still reach later papers. */
const AHEAD = 14 * 86400_000;
type Tx = Prisma.TransactionClient;
const lock = (tx: Tx) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('timetable'))`;

let ready: Promise<void> | null = null;
/** Puts every date of the timetable in the database. A paper that exists is left as the admin set it. */
async function makeSlots() {
  const slots = allSlots(), have = await db.mockExam.count({ where: SCHEDULED });
  if (have >= slots.length) return;
  const { examPattern } = await getSettings();
  await db.mockExam.createMany({ skipDuplicates: true, data: slots.map((s) => ({
    id: s.id, title: s.title, description: s.about, kind: "CUSTOM" as const, series: s.series, durationMin: s.minutes, opensAt: s.opens, closesAt: s.closes, ranked: s.ranked, proctoring: "OPTIONAL",
    publishStatus: "PUBLISHED" as const, reviewStatus: "PENDING" as const, pattern: { sections: SUBJECTS.map((subject) => ({ subject, ...s.each })), marks: examPattern.marks },
  })) });
}
/** Makes the timetable, and chooses questions for the papers of the next two weeks. Runs when someone looks, so no scheduler is needed. */
export async function ensureTimetable() {
  await (ready ??= makeSlots().catch((e) => { ready = null; throw e; }));
  const now = Date.now();
  const empty = await db.mockExam.findMany({ where: { ...SCHEDULED, opensAt: { lte: new Date(now + AHEAD) }, closesAt: { gt: new Date(now) }, items: { none: {} } }, orderBy: { opensAt: "asc" }, select: { id: true } });
  for (const m of empty) await fillPaper(m.id);
}

const poolFor = async (tx: Tx, slot: Slot, subject: string, type: (typeof TYPES)[number]) =>
  (await tx.question.findMany({
    where: { publishStatus: "PUBLISHED", reserved: false, type, passageId: null, subject: { slug: subject }, ...(slot.scope === "ALL" ? { level: { gte: 2 } } : { chapter: { slug: { in: CLASS_CHAPTERS[slot.scope] } } }) },
    select: { id: true, chapterId: true, numericalAnswer: true }, orderBy: { id: "asc" },
  })).filter((q) => type === "MCQ" || Number.isInteger(q.numericalAnswer)); // JEE Main 2027: integer answers only

/** When each question was last put in a paper of the timetable. */
async function usage(tx: Tx) {
  const rows = await tx.mockExamQuestion.findMany({ where: { mockExam: SCHEDULED }, select: { questionId: true, mockExam: { select: { opensAt: true } } } });
  const last = new Map<string, number>();
  for (const r of rows) last.set(r.questionId, Math.max(last.get(r.questionId) ?? 0, r.mockExam.opensAt?.getTime() ?? 0));
  return last;
}

/** Chooses the questions of an empty paper. Returns how many it has. */
export async function fillPaper(id: string): Promise<number> {
  const slot = slotOf(id);
  if (!slot) return 0;
  return db.$transaction(async (tx) => {
    await lock(tx); // two visitors at once must not fill the same paper twice
    const have = await tx.mockExamQuestion.count({ where: { mockExamId: id } });
    if (have) return have;
    const last = await usage(tx), items: { questionId: string; section: string }[] = [];
    for (const subject of SUBJECTS) {
      const chapters = new Set<string>();
      for (const type of TYPES) {
        const n = type === "MCQ" ? slot.each.mcq : slot.each.numerical, pool = await poolFor(tx, slot, subject, type);
        items.push(...pickRested(pool, n, last, (l) => pickSeeded(l, l.length, `${id}:${subject}:${type}`), chapters).map((q) => ({ questionId: q.id, section: subject })));
      }
    }
    await tx.mockExamQuestion.createMany({ data: items.map((i, order) => ({ ...i, order, mockExamId: id })) });
    return items.length;
  }, { timeout: 30_000 });
}

/** Replaces one question by the longest-rested one of the same subject and type. Not once a student has started. */
export async function swapQuestion(id: string, questionId: string) {
  const slot = slotOf(id);
  if (!slot) throw new HttpError(404, "This paper is not in the timetable.");
  await db.$transaction(async (tx) => {
    await lock(tx);
    if (await tx.mockAttempt.count({ where: { mockExamId: id } })) throw new HttpError(409, "A student has already started this paper, so its questions can no longer change.");
    const items = await tx.mockExamQuestion.findMany({ where: { mockExamId: id }, include: { question: { select: { type: true } } } });
    const old = items.find((i) => i.questionId === questionId);
    if (!old) throw new HttpError(404, "That question is not in this paper.");
    const inPaper = new Set(items.map((i) => i.questionId)), last = await usage(tx);
    const pool = (await poolFor(tx, slot, old.section, old.question.type as "MCQ" | "NUMERICAL")).filter((q) => !inPaper.has(q.id));
    const [next] = pickRested(pool, 1, last, (l) => pickSeeded(l, l.length, `${id}:${questionId}`));
    if (!next) throw new HttpError(409, "The question bank has no other question of this kind.");
    await tx.mockExamQuestion.delete({ where: { mockExamId_questionId: { mockExamId: id, questionId } } });
    await tx.mockExamQuestion.create({ data: { mockExamId: id, questionId: next.id, order: old.order, section: old.section } });
  }, { timeout: 30_000 });
}
export { isScheduled };
