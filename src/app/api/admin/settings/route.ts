import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { body, handler } from "@/lib/api";
import { saveSetting } from "@/lib/config";
import { FEATURE_KEYS } from "@/lib/features";

const count = z.number().int().min(0).max(40);
const typeMarks = z.object({ correct: z.number().int().min(1).max(10), wrong: z.number().int().min(-5).max(0), partial: z.boolean().optional() });
const weight = z.number().int().min(0).max(100);
const weights = z.object({ syllabus: weight, mocks: weight, accuracy: weight, consistency: weight, revision: weight, speed: weight }).refine((w) => Object.values(w).reduce((a, x) => a + x, 0) === 100, "The six parts must add up to 100");
const advancedPaper = z.object({
  name: z.string().min(3).max(120), durationMin: z.number().int().min(10).max(360), source: z.string().max(600),
  perSubject: z.object({ MCQ: count, MULTIPLE: count, NUMERICAL: count, MATCH: count }),
  types: z.object({ MCQ: typeMarks, MULTIPLE: typeMarks, NUMERICAL: typeMarks, MATCH: typeMarks }),
});
const schema = z.discriminatedUnion("key", [
  z.object({
    key: z.literal("examPattern"),
    value: z.object({
      name: z.string().min(3).max(120),
      durationMin: z.number().int().min(10).max(360),
      sections: z.array(z.object({ subject: z.enum(["physics", "chemistry", "mathematics"]), mcq: z.number().int().min(0).max(60), numerical: z.number().int().min(0).max(30) })).min(1),
      marks: z.object({ correct: z.number().int().min(1).max(10), incorrectMcq: z.number().int().min(-5).max(0), incorrectNumerical: z.number().int().min(-5).max(0), unattempted: z.number().int().min(-1).max(0) }),
      source: z.string().max(600),
    }),
  }),
  z.object({ key: z.literal("advancedPattern"), value: advancedPaper }),
  z.object({ key: z.literal("advancedPattern2"), value: advancedPaper }),
  z.object({ key: z.literal("readiness"), value: z.object({ main: weights, advanced: weights }) }),
  z.object({ key: z.literal("plans"), value: z.object({ enabled: z.boolean(), premiumAiLimit: z.number().int().min(0).max(1000), premiumFeatures: z.array(z.enum(FEATURE_KEYS)).max(FEATURE_KEYS.length) }) }),
  z.object({
    key: z.literal("proctor"),
    value: z.object({ warnLimit: z.number().int().min(1).max(50), onLimit: z.enum(["FLAG", "RECORD"]), faceCheck: z.boolean(), snapshotSec: z.union([z.literal(0), z.number().int().min(30).max(1800)]), snapshotDays: z.number().int().min(1).max(30) }),
  }),
  z.object({ key: z.literal("ai"), value: z.object({ enabled: z.boolean(), dailyLimit: z.number().int().min(0).max(500) }) }),
  z.object({ key: z.literal("examDates"), value: z.array(z.object({ label: z.string().min(3).max(120), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })).min(1).max(10) }),
  z.object({ key: z.literal("syllabus"), value: z.object({ version: z.string().min(3).max(200), note: z.string().max(1000) }) }),
  z.object({ key: z.literal("gym"), value: z.object({ minAccuracy: z.number().int().min(0).max(100), minCompletion: z.number().int().min(10).max(100) }) }),
  z.object({
    key: z.literal("srs"),
    value: z.object({ firstIntervalDays: z.number().int().min(1).max(10), secondIntervalDays: z.number().int().min(1).max(30), maxIntervalDays: z.number().int().min(7).max(365), mistakeReviewDays: z.array(z.number().int().min(1).max(90)).min(1).max(8) }),
  }),
  z.object({ key: z.literal("mastery"), value: z.object({ minAttempts: z.number().int().min(1).max(100), minAccuracy: z.number().int().min(0).max(100), minLevelCleared: z.number().int().min(1).max(5), minRevisions: z.number().int().min(0).max(10) }) }),
]);

export const PUT = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const input = await body(req, schema);
  await saveSetting(input.key, input.value as never);
  await audit(admin, "Changed settings", input.key);
  return { ok: true };
});
