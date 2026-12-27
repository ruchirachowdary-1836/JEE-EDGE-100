import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { getSettings } from "@/lib/config";
import { settleIfExpired } from "@/lib/exam";
import { fitsTypes, pickSet } from "@/lib/practice";
import { fillPaper, isScheduled } from "@/lib/timetable";
import { startBlock } from "@/lib/timetable-plan";
import { requireFeature } from "@/lib/entitlements";

const schema = z.union([
  z.object({
    mode: z.literal("mock"), mockExamId: z.string().min(1),
    /** the student's agreement to the camera check. Every new attempt needs it */
    consent: z.object({ camera: z.literal(true), pictures: z.boolean(), browser: z.string().max(200).default("") }).optional(),
  }),
  z.object({
    mode: z.literal("custom"),
    title: z.string().trim().min(3).max(120),
    chapterSlugs: z.array(z.string()).max(60).default([]),
    subject: z.string().optional(),
    topicSlug: z.string().max(120).optional(),
    topicSlugs: z.array(z.string().max(120)).max(30).optional(),
    difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).optional(),
    type: z.enum(["MCQ", "NUMERICAL"]).optional(),
    /** ADVANCED brings in its own formats and per-type marks, part marks included */
    paper: z.enum(["MAIN", "ADVANCED"]).default("MAIN"),
    formats: z.array(z.enum(["MCQ", "NUMERICAL", "MULTIPLE", "MATCH", "INTEGER", "PARAGRAPH"])).max(6).default([]),
    minLevel: z.number().int().min(1).max(5).optional(),
    source: z.enum(["ANY", "PRACTICE", "PYQ"]).default("ANY"),
    year: z.number().int().min(2000).max(2100).optional(),
    count: z.number().int().min(3, "At least 3 questions").max(90, "At most 90 questions"),
    minutesPerQuestion: z.number().min(0.5).max(6),
  }),
]);

export const POST = handler(async (req) => {
  const user = await apiUser();
  const input = await body(req, schema);
  let mockExamId: string;

  if (input.mode === "mock") {
    const mock = await db.mockExam.findUnique({ where: { id: input.mockExamId }, include: { _count: { select: { items: true } } } });
    if (!mock || (mock.publishStatus !== "PUBLISHED" && mock.ownerId !== user.id)) throw new HttpError(404, "Mock test not found.");
    if (mock.opensAt && mock.opensAt.getTime() > Date.now()) throw new HttpError(403, startBlock(mock, false)!);
    if (mock._count.items === 0 && !(isScheduled(mock.id) && (await fillPaper(mock.id)))) throw new HttpError(400, "This mock test has no questions yet.");
    mockExamId = mock.id;
    // resume an unfinished attempt instead of starting a duplicate
    const open = await db.mockAttempt.findFirst({ where: { userId: user.id, mockExamId, status: "IN_PROGRESS" }, orderBy: { startedAt: "desc" } });
    if (open) {
      await settleIfExpired(open.id);
      const fresh = await db.mockAttempt.findUnique({ where: { id: open.id } });
      if (fresh?.status === "IN_PROGRESS") return { attemptId: open.id, resumed: true };
    }
    if (!input.consent) throw new HttpError(400, "Every test is taken with the camera on. Open the test page, turn your camera on and agree to the camera check.");
  } else {
    const settings = await getSettings();
    const advanced = input.paper === "ADVANCED";
    if (advanced) await requireFeature(user, "ADVANCED_ARENA");
    // JEE Main marking covers only JEE Main formats (single correct, numerical), so the others need an Advanced test.
    const where: Prisma.QuestionWhereInput = { publishStatus: "PUBLISHED", reserved: false, ...(advanced ? {} : { type: { in: ["MCQ", "NUMERICAL"] } }) };
    if (input.minLevel) where.AND = [{ OR: [{ level: { gte: input.minLevel } }, { passageId: { not: null } }] }];
    const slugs = input.chapterSlugs ?? [];
    if (slugs.length) where.chapter = { slug: { in: slugs } };
    if (input.subject) where.subject = { slug: input.subject };
    if (input.source !== "ANY") where.source = input.source;
    if (input.year) where.pyqYear = input.year;
    if (input.topicSlug) where.topic = { slug: input.topicSlug };
    if (input.topicSlugs?.length) where.topic = { slug: { in: input.topicSlugs } };
    if (input.difficulty) where.difficulty = input.difficulty;
    if (input.type) where.type = input.type;
    const pool = await db.question.findMany({ where, select: { id: true, type: true, numericalAnswer: true, passageId: true, subject: { select: { slug: true } } } }).then((l) => l.filter((q) => fitsTypes(advanced ? input.formats : [], q)));
    if (pool.length < (advanced ? 1 : 3)) throw new HttpError(400, `Only ${pool.length} published question(s) match. Choose more chapters or a different source.`);
    // questions about one paragraph are taken together
    const byId = new Map(pool.map((q) => [q.id, q])), picked = pickSet(pool.map((q) => ({ id: q.id, topicId: null, level: null, passageId: q.passageId, last: null })), new Map(), input.count, false).map((id) => byId.get(id)!);
    const order = ["physics", "chemistry", "mathematics"];
    picked.sort((a, b) => order.indexOf(a.subject.slug) - order.indexOf(b.subject.slug));
    // sets that were built but never started are dropped, so they do not pile up
    await db.mockExam.deleteMany({ where: { ownerId: user.id, attempts: { none: {} } } });
    const mock = await db.mockExam.create({
      data: {
        title: input.title,
        kind: slugs.length ? "CHAPTER" : "CUSTOM",
        durationMin: Math.max(5, Math.round(picked.length * input.minutesPerQuestion)),
        pattern: { sections: order.map((s) => ({ subject: s, mcq: 0, numerical: 0 })), marks: settings.examPattern.marks, ...(advanced ? { types: settings.advancedPattern.types } : {}) },
        paper: input.paper,
        publishStatus: "DRAFT",
        ownerId: user.id,
        description: picked.length < input.count ? `Only ${picked.length} questions were available for this selection.` : "",
        items: { create: picked.map((q, i) => ({ questionId: q.id, order: i, section: q.subject.slug })) },
      },
    });
    return { mockExamId: mock.id }; // the test itself starts on the check page, once the camera is on
  }

  const mock = await db.mockExam.findUniqueOrThrow({ where: { id: mockExamId }, include: { items: { select: { questionId: true } } } });
  return db.$transaction(async (tx) => {
    // one start at a time per student and test, so two quick clicks cannot make two attempts
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${user.id + mockExamId}))`;
    const mine = await tx.mockAttempt.findMany({ where: { userId: user.id, mockExamId }, select: { id: true, status: true } });
    const live = mine.find((a) => a.status === "IN_PROGRESS");
    if (live) return { attemptId: live.id, resumed: true };
    const block = startBlock(mock, mine.length > 0);
    if (block) throw new HttpError(403, block);
    const open = !mock.closesAt || mock.closesAt.getTime() > Date.now();
    const now = new Date();
    const attempt = await tx.mockAttempt.create({
      data: {
        userId: user.id, mockExamId, startedAt: now,
        endsAt: new Date(now.getTime() + mock.durationMin * 60_000),
        mode: "PROCTORED", consentAt: now, consent: input.consent, events: { create: { kind: "STARTED" } },
        rankEligible: mock.ranked && open && mine.length === 0 && user.role === "STUDENT",
        responses: { create: mock.items.map((it) => ({ questionId: it.questionId })) },
      },
    });
    return { attemptId: attempt.id, resumed: false };
  });
});
