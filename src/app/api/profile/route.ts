import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, createSession, hashPassword, verifyPassword, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { phoneSchema } from "@/lib/phone";
import { rollFor } from "@/lib/roll";

const str = (max: number) => z.string().trim().max(max).optional();
const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
  // blank is accepted only while the account has no number yet
  phone: z.union([z.literal(""), phoneSchema]).optional(),
  className: str(30), school: str(100), city: str(60), state: str(60),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date"),
  dailyHours: z.number().min(1).max(14),
  dailyQuestionTarget: z.number().int().min(5).max(400),
  reviewDays: z.array(z.number().int().min(1).max(90)).min(2, "Use at least two review gaps").max(8).refine((d) => d.every((x, i) => i === 0 || x > d[i - 1]), "Each review gap must be longer than the one before").or(z.array(z.never()).length(0)).optional(),
  onBoards: z.boolean().optional(),
  targetExam: z.enum(["MAIN", "ADVANCED", "BOTH"]).optional(),
  advancedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date").nullable().optional(),
  targetMainScore: z.number().int().min(0).max(300, "JEE Main is out of 300").nullable().optional(),
  targetAdvancedScore: z.number().int().min(0).max(400).nullable().optional(),
  prepLevel: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"]).optional(),
});

export const PATCH = handler(async (req) => {
  const user = await apiUser();
  const input = await body(req, profileSchema);
  const examDate = new Date(`${input.examDate}T09:00:00+05:30`);
  if (Number.isNaN(examDate.getTime())) throw new HttpError(400, "Invalid exam date.");
  if (examDate.getTime() < Date.now() - 86400_000) throw new HttpError(400, "The exam date must be in the future.");
  const { name, phone, className, school, city, state } = input;
  const before = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { phone: true, className: true } });
  if (phone === "" && before.phone) throw new HttpError(400, "Enter a valid phone number.");
  await db.user.update({ where: { id: user.id }, data: { name, phone, className, school, city, state } });
  if (className !== undefined && className !== before.className) await rollFor(user.id, true);
  const advancedDate = input.advancedDate ? new Date(`${input.advancedDate}T09:00:00+05:30`) : input.advancedDate === undefined ? undefined : null;
  if (advancedDate && Number.isNaN(advancedDate.getTime())) throw new HttpError(400, "Invalid JEE Advanced date.");
  const data = { examDate, advancedDate, dailyHours: input.dailyHours, dailyQuestionTarget: input.dailyQuestionTarget, reviewDays: input.reviewDays, onBoards: input.onBoards, targetExam: input.targetExam, targetMainScore: input.targetMainScore, targetAdvancedScore: input.targetAdvancedScore, prepLevel: input.prepLevel };
  await db.studentProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
  return { ok: true };
});

const pwSchema = z.object({
  current: z.string().min(1, "Enter your current password"),
  next: z.string().min(8, "New password must be at least 8 characters").max(128).regex(/[A-Za-z]/, "Needs a letter").regex(/[0-9]/, "Needs a number"),
});

export const POST = handler(async (req) => {
  const user = await apiUser();
  const input = await body(req, pwSchema);
  const row = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(input.current, row.passwordHash))) throw new HttpError(400, "Current password is incorrect.");
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(input.next) } });
  // a new password signs every device out; this one gets a fresh session
  await db.session.deleteMany({ where: { userId: user.id } });
  await createSession(user.id);
  return { ok: true };
});
