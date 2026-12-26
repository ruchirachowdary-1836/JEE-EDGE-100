import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { getSettings } from "@/lib/config";
import { audit } from "@/lib/audit";
import type { QType } from "@/lib/scoring";

const schema = z.object({
  title: z.string().trim().min(3).max(150),
  description: z.string().max(1000).default(""),
  kind: z.enum(["FULL", "CUSTOM"]),
  paper: z.enum(["MAIN", "ADVANCED"]).default("MAIN"),
  /** which JEE Advanced paper pattern to follow */
  paperNo: z.union([z.literal(1), z.literal(2)]).default(1),
  series: z.enum(["", "DAILY", "WEEKLY", "FULL", "SUBJECT", "CHAPTER"]).default(""),
  chapterSlug: z.string().max(120).default(""),
  opensAt: z.string().datetime({ offset: true }).nullable().default(null),
  closesAt: z.string().datetime({ offset: true }).nullable().default(null),
  ranked: z.boolean().default(false),
  proctoring: z.enum(["OFF", "OPTIONAL", "REQUIRED"]).default("OPTIONAL"),
  durationMin: z.number().int().min(5).max(360),
  /** per-subject counts for JEE Main; a JEE Advanced paper takes its counts from the settings.
   * defaults to the configured exam pattern for FULL mocks */
  sections: z.array(z.object({ subject: z.string(), mcq: z.number().int().min(0).max(60), numerical: z.number().int().min(0).max(30) })).min(1),
  sources: z.enum(["ANY", "PYQ", "PRACTICE"]).default("ANY"),
  onlyVerified: z.boolean().default(false),
});

function shuffle<T>(a: T[]) { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

/** Assemble a mock from the published bank following a pattern. Fails honestly if the bank is too small. */
export const POST = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const input = await body(req, schema);
  if (input.opensAt && input.closesAt && input.opensAt >= input.closesAt) throw new HttpError(400, "The test must close after it opens.");
  const settings = await getSettings(), adv = input.paperNo === 2 ? settings.advancedPattern2 : settings.advancedPattern;
  const items: { questionId: string; section: string }[] = [];
  const shortages: string[] = [];
  for (const s of input.sections) {
    const wanted: [QType, number][] = input.paper === "ADVANCED" ? (["MCQ", "MULTIPLE", "NUMERICAL", "MATCH"] as const).map((t) => [t, adv.perSubject[t]]) : [["MCQ", s.mcq], ["NUMERICAL", s.numerical]];
    for (const [type, n] of wanted) {
      if (!n) continue;
      const pool = await db.question.findMany({
        where: { publishStatus: "PUBLISHED", reserved: false, subject: { slug: s.subject }, type, ...(input.chapterSlug ? { chapter: { slug: input.chapterSlug } } : {}), ...(input.paper === "ADVANCED" && type !== "MATCH" && type !== "MULTIPLE" ? { level: { gte: 4 } } : {}), ...(input.sources !== "ANY" ? { source: input.sources } : {}), ...(input.onlyVerified ? { reviewStatus: "VERIFIED" } : {}) },
        select: { id: true, numericalAnswer: true },
      }).then((qs) => (type === "NUMERICAL" && input.paper === "MAIN" ? qs.filter((q) => q.numericalAnswer !== null && Number.isInteger(q.numericalAnswer)) : qs)); // JEE Main 2027: integer answers only
      if (pool.length < n) shortages.push(`${s.subject} ${type === "NUMERICAL" ? "NUMERICAL (integer answers)" : type}: need ${n}, have ${pool.length}`);
      shuffle(pool).slice(0, n).forEach((q) => items.push({ questionId: q.id, section: s.subject }));
    }
  }
  if (shortages.length) throw new HttpError(400, `Not enough published questions — ${shortages.join("; ")}.`);
  const mock = await db.mockExam.create({
    data: {
      title: input.title, description: input.description, kind: input.kind, durationMin: input.durationMin,
      paper: input.paper, paperNo: input.paper === "ADVANCED" ? input.paperNo : 0, series: input.series, opensAt: input.opensAt, closesAt: input.closesAt, ranked: input.ranked, proctoring: input.proctoring,
      pattern: { sections: input.sections, marks: settings.examPattern.marks, ...(input.paper === "ADVANCED" ? { types: adv.types } : {}) }, publishStatus: "DRAFT",
      items: { create: items.map((it, i) => ({ ...it, order: i })) },
    },
  });
  await audit(admin, "Assembled a test", mock.id, input.title);
  return { id: mock.id, count: items.length };
});

export const DELETE = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const id = new URL(req.url).searchParams.get("id");
  if (!id) throw new HttpError(400, "Missing id.");
  const attempts = await db.mockAttempt.count({ where: { mockExamId: id } });
  if (attempts) throw new HttpError(409, "Students have attempted this mock; unpublish it instead so their results stay intact.");
  await db.mockExam.delete({ where: { id } });
  await audit(admin, "Deleted a test", id);
  return { ok: true };
});
