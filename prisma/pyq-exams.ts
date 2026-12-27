import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Prisma, PrismaClient } from "@prisma/client";
import papers from "../content/pyq-papers/papers.json";

/**
 * Turns every past paper into its own test: one shift, one test, questions in the order of the paper.
 * Data: content/pyq-papers/exams/{paper}.json (answers, chapters, notes) and content/pyq-papers/questions/{paper}/NN.webp (pictures).
 * A fingerprint per paper is kept in AppConfig, so a deploy that changes nothing here costs one query.
 */
type Q = {
  n: number; s: string; /** chapter slug */ c: string; /** name of a chapter that has left the syllabus */ l?: string;
  t: "M" | "N"; a?: (string | number)[]; bonus?: 1; tol?: number; size: [number, number] | null; note?: string; text?: string; options?: string[];
};
type Exam = { key: "nta" | "key" | "own"; questions: Q[] };
type Paper = (typeof papers)[number];

const KEY = "pyqExams", FORMAT = 2;
const LETTERS = ["A", "B", "C", "D"];
const SOURCE = { nta: "NTA final answer key", key: "published answer key", own: "answer worked out by JEE EDGE 100, not an official key" };
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
export const paperTitle = (p: Paper) => `JEE Main ${p.year}, ${day(p.date)}, Shift ${p.shift}`;

export async function seedPyqExams(db: PrismaClient, chapterId: Record<string, string>, subjectId: Record<string, string>, chapterSubject: Record<string, string>, marks: Prisma.InputJsonObject) {
  const done = ((await db.appConfig.findUnique({ where: { key: KEY } }))?.value ?? {}) as Record<string, string>;
  let changed = 0;
  // a paper taken off the list goes, unless a student has sat it: then it is only hidden, and the result stays
  const gone = await db.mockExam.findMany({ where: { series: "PYQ", id: { startsWith: "pyq-", notIn: papers.map((p) => `pyq-${p.id}`) } }, select: { id: true, _count: { select: { attempts: true } } } });
  for (const m of gone) {
    if (m._count.attempts) await db.mockExam.update({ where: { id: m.id }, data: { publishStatus: "DRAFT" } });
    else await db.$transaction([db.mockExam.delete({ where: { id: m.id } }), db.question.deleteMany({ where: { id: { startsWith: `${m.id}-q` } } })]);
    delete done[m.id.slice(4)];
  }
  for (const p of papers) {
    const raw = readFileSync(join(process.cwd(), "content", "pyq-papers", "exams", `${p.id}.json`), "utf8").replace(/\r\n/g, "\n");
    const print = createHash("sha256").update(JSON.stringify([FORMAT, p.date, p.shift, p.paper, marks]) + raw).digest("hex").slice(0, 16);
    if (done[p.id] === print) continue;
    const exam = JSON.parse(raw) as Exam, mockId = `pyq-${p.id}`;
    // the options of the April 2023 papers are numbered, all others are lettered
    const labels = p.year === 2023 ? ["1", "2", "3", "4"] : LETTERS;

    const questions = exam.questions.map((q) => {
      const id = `${mockId}-q${String(q.n).padStart(2, "0")}`;
      if (!chapterId[q.c]) throw new Error(`Unknown chapter in ${id}: ${q.c}`);
      const nums = q.t === "N" ? (q.a ?? [0]).map(Number) : [];
      const right = (q.a ?? []).map((a) => (q.t === "N" ? String(a) : `(${labels[LETTERS.indexOf(String(a))]})`)).join(" or ");
      const picture = `![Question ${q.n}](/api/pyq-image/${p.id}/${String(q.n).padStart(2, "0")}#${q.size?.join("x")})`;
      return {
        id, right: q.t === "M" ? (q.a ?? []).map(String) : null, options: q.options,
        data: {
          source: "PYQ" as const, reserved: true, type: q.t === "N" ? ("NUMERICAL" as const) : ("MCQ" as const), subjectId: subjectId[chapterSubject[q.c]], chapterId: chapterId[q.c],
          statement: (q.text ?? picture) + (q.note ? `\n\n> **Note:** ${q.note}` : ""),
          numericalAnswer: q.t === "N" ? nums[0] : null, altAnswers: nums.slice(1), numericalTolerance: q.tol ?? 0.001, bonus: !!q.bonus,
          solution: q.bonus ? "This question was withdrawn or has no correct option, so it carries full marks for everyone." : `Answer: **${right}**.\n\nSource of the answer: ${SOURCE[exam.key]}. A worked solution has not been written for this question yet.`,
          conceptTested: q.l ?? "", formulaUsed: "", whyFormula: "", commonMistakes: "", approxTimeSec: 120,
          pyqYear: p.year, pyqSession: `Session ${p.session}`, pyqShift: `Shift ${p.shift}`, pyqDate: new Date(`${p.date}T00:00:00Z`), sourceAttribution: `JEE Main ${p.year}, ${p.date}, Shift ${p.shift} (NTA)`,
          publishStatus: "PUBLISHED" as const, reviewStatus: exam.key === "own" ? ("PENDING" as const) : ("VERIFIED" as const),
        },
      };
    });
    const options = questions.flatMap((q) => (q.right ? LETTERS.map((l, order) => ({ id: `${q.id}-${l.toLowerCase()}`, questionId: q.id, label: labels[order], text: q.options?.[order] ?? "", isCorrect: q.right!.includes(l), order })) : []));

    const names = [...new Set(exam.questions.map((q) => q.s))];
    const count = (s: string, t: Q["t"]) => exam.questions.filter((q) => q.s === s && q.t === t).length;
    const sections = names.map((subject) => ({ subject, mcq: count(subject, "M"), numerical: count(subject, "N") }));
    // only the 2022 and 2023 papers printed ten numericals to choose five from
    const cap = sections.some((s) => s.numerical >= 10) ? { numericalCap: 5 } : {};
    const mock = {
      title: paperTitle(p), kind: "FULL" as const, series: "PYQ", durationMin: 180, ranked: false, publishStatus: "PUBLISHED" as const,
      reviewStatus: exam.key === "own" ? ("PENDING" as const) : ("VERIFIED" as const), pattern: { sections, marks, ...cap },
      description: `The ${exam.questions.length} questions of this shift, in the order of the paper.`,
    };

    const known = new Set((await db.question.findMany({ where: { id: { startsWith: `${mockId}-q` } }, select: { id: true } })).map((q) => q.id));
    await db.$transaction([
      db.question.createMany({ data: questions.filter((q) => !known.has(q.id)).map((q) => ({ id: q.id, ...q.data })) }),
      ...questions.filter((q) => known.has(q.id)).map((q) => db.question.update({ where: { id: q.id }, data: q.data })),
      // option rows keep their ids, so answers already given still point at the right option
      db.questionOption.createMany({ data: options, skipDuplicates: true }),
      ...options.filter((o) => known.has(o.questionId)).map(({ id, ...o }) => db.questionOption.update({ where: { id }, data: o })),
      db.mockExam.upsert({ where: { id: mockId }, create: { id: mockId, ...mock }, update: mock }),
      db.mockExamQuestion.createMany({ data: exam.questions.map((q, order) => ({ mockExamId: mockId, questionId: questions[order].id, order, section: q.s })), skipDuplicates: true }),
    ]);
    done[p.id] = print; changed++;
    await db.appConfig.upsert({ where: { key: KEY }, create: { key: KEY, value: done }, update: { value: done } });
  }
  console.log(`  ${papers.length} past papers as tests, ${changed} new or updated`);
}
