import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { generatePlan } from "@/lib/plan";
import { aimAtWeak, planDayOf, recoverMissed } from "@/lib/plan-server";
import { advancedDateFor, examDateFor } from "@/lib/queries";
import { chapterScores, masteryFor } from "@/lib/learn";
import { daysBetween, startOfIstDay } from "@/lib/utils";

const subject = z.enum(["physics", "chemistry", "mathematics"]);
const generateSchema = z.object({
  action: z.literal("generate"),
  dailyHours: z.number().min(2, "Plan at least 2 hours a day").max(12, "More than 12 hours a day is not sustainable"),
  completedChapterIds: z.array(z.string()).max(100),
  length: z.union([z.literal(30), z.literal(60), z.literal(90)]).default(60),
  targetExam: z.enum(["MAIN", "ADVANCED", "BOTH"]).optional(),
  targetMainScore: z.number().int().min(0).max(300).nullable().optional(),
  targetAdvancedScore: z.number().int().min(0).max(400).nullable().optional(),
  prepLevel: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
  weakSubjects: z.array(subject).max(3).optional(),
  strongSubjects: z.array(subject).max(3).optional(),
  /** let the plan move missed tasks and re-aim practice by itself, once a day */
  auto: z.boolean().default(false),
});
const autoSchema = z.object({ action: z.literal("auto"), on: z.boolean() });
const taskSchema = z.union([
  z.object({ taskId: z.string().min(1), completed: z.boolean() }),
  /** move one task to another day of the plan */
  z.object({ taskId: z.string().min(1), day: z.number().int().min(1).max(200) }),
]);

export const POST = handler(async (req) => {
  const user = await apiUser();
  const raw = await req.json().catch(() => null);
  if (!raw || typeof raw !== "object") throw new HttpError(400, "Request body must be JSON.");

  if ((raw as { action?: string }).action === "generate") {
    const input = generateSchema.parse(raw);
    const saved = await db.studentProfile.findUnique({ where: { userId: user.id } });
    const about = { targetExam: input.targetExam ?? saved?.targetExam ?? "BOTH", prepLevel: input.prepLevel ?? saved?.prepLevel ?? "INTERMEDIATE", weakSubjects: input.weakSubjects ?? saved?.weakSubjects ?? [], strongSubjects: input.strongSubjects ?? saved?.strongSubjects ?? [] };
    if (about.weakSubjects.some((x) => about.strongSubjects.includes(x))) throw new HttpError(400, "A subject cannot be both weak and strong.");
    const examDate = about.targetExam === "ADVANCED" ? await advancedDateFor(user.id) : (await examDateFor(user.id)).date;
    const start = startOfIstDay();
    const daysLeft = daysBetween(start, examDate);
    if (daysLeft < 7) throw new HttpError(400, "Your exam is less than a week away — use the one- or three-day revision tracks in the Revision Centre instead.");
    const days = Math.min(input.length, daysLeft);
    const chapters = await db.chapter.findMany({ where: { publishStatus: "PUBLISHED", syllabusStatus: "EXAMINABLE" }, include: { subject: true } });
    // what the student says counts until there are answers to measure; then both do
    const measured = chapterScores(await masteryFor(user.id));
    const extra = (slug: string, sub: string) => { const m = measured.get(slug); return (about.weakSubjects.includes(sub) ? 2 : about.strongSubjects.includes(sub) ? -1 : 0) + (m && m.tried >= 4 && m.score < 50 ? 2 : 0); };
    const tasks = generatePlan({
      days, level: about.prepLevel, exam: about.targetExam, dailyHours: input.dailyHours, completedChapterIds: input.completedChapterIds,
      chapters: chapters.map((c) => ({ id: c.id, name: c.name, subject: c.subject.slug, planWeight: Math.max(1, c.planWeight + extra(c.slug, c.subject.slug)), focus: extra(c.slug, c.subject.slug) >= 2 })),
    });
    const plan = await db.$transaction(async (tx) => {
      await tx.studyPlan.updateMany({ where: { userId: user.id, active: true }, data: { active: false } });
      const made = await tx.studyPlan.create({ data: { userId: user.id, startDate: start, examDate, dailyHours: input.dailyHours, basis: { ...about, auto: input.auto } } });
      await tx.planTask.createMany({ data: tasks.map((t) => ({ ...t, planId: made.id })) });
      return made;
    });
    const goals = { ...about, targetMainScore: input.targetMainScore, targetAdvancedScore: input.targetAdvancedScore };
    await db.studentProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, dailyHours: input.dailyHours, completedChapterIds: input.completedChapterIds, ...goals }, update: { dailyHours: input.dailyHours, completedChapterIds: input.completedChapterIds, ...goals } });
    return { ok: true, planId: plan.id, days, tasks: tasks.length };
  }

  const action = (raw as { action?: string }).action;
  if (action === "recover" || action === "adjust" || action === "auto") {
    const plan = await db.studyPlan.findFirst({ where: { userId: user.id, active: true }, include: { tasks: true } });
    if (!plan) throw new HttpError(404, "No active plan.");
    if (action === "recover") return recoverMissed(plan);
    if (action === "adjust") return aimAtWeak(user.id, plan);
    const { on } = autoSchema.parse(raw);
    await db.studyPlan.update({ where: { id: plan.id }, data: { basis: { ...((plan.basis as object | null) ?? {}), auto: on } } });
    return { ok: true, auto: on };
  }

  throw new HttpError(400, "Unknown action.");
});

export const PATCH = handler(async (req) => {
  const user = await apiUser();
  const input = await body(req, taskSchema);
  const task = await db.planTask.findUnique({ where: { id: input.taskId }, include: { plan: true } });
  if (!task || task.plan.userId !== user.id) throw new HttpError(404, "Task not found.");
  if ("day" in input) {
    const last = (await db.planTask.aggregate({ where: { planId: task.planId }, _max: { day: true } }))._max.day ?? 0;
    if (task.completedAt) throw new HttpError(409, "This task is already done.");
    if (input.day < planDayOf(task.plan.startDate) || input.day > last) throw new HttpError(400, "Choose a day between today and the end of your plan.");
    if (input.day !== task.day) await db.planTask.update({ where: { id: task.id }, data: { day: input.day, rescheduledFrom: task.rescheduledFrom ?? task.day } });
    return { ok: true, day: input.day };
  }
  await db.planTask.update({ where: { id: task.id }, data: { completedAt: input.completed ? new Date() : null } });
  return { ok: true };
});
