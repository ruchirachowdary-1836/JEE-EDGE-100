import { z } from "zod";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { audit } from "@/lib/audit";
import { csvResponse, istStamp } from "@/lib/csv";
import { db } from "@/lib/db";
import { normalizePhone } from "@/lib/phone";
import { rollFor } from "@/lib/roll";
import { isSample } from "@/lib/sample";
import { allStudents, filterStudents } from "@/lib/site-results";

/** CSV of the filtered list */
export const GET = handler(async (req) => {
  await apiUser("ADMIN");
  const p = new URL(req.url).searchParams;
  const list = filterStudents(await allStudents(), { q: p.get("q") ?? "", show: p.get("show") ?? "", sort: p.get("sort") ?? "" });
  const head = ["Name", "Roll no.", "Email", "Phone", "Class", "School", "City / State", "Joined", "Exams", "Average %", "Best %", "Last exam"];
  return csvResponse([head, ...list.map((s) => [s.name, s.rollNo, s.email, s.phone, s.className, s.school, s.place, istStamp(s.joinedAt), s.exams, s.average ?? "", s.best ?? "", s.lastExamAt ? istStamp(s.lastExamAt) : ""])], "jee-edge-100-students.csv");
});

const ref = { source: z.enum(["site", "app"]), id: z.string().min(1) };
const str = (max: number) => z.string().trim().max(max).default("");
const optDate = z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD")]).optional();

const editSchema = z.object({
  ...ref,
  name: z.string().trim().min(2).max(60),
  email: z.string().trim().toLowerCase().email().max(120),
  phone: z.string().trim().max(30),
  className: str(30),
  school: str(100),
  city: str(60),
  state: str(60),
  joinedAt: optDate,
  lastSeenAt: optDate,
  examDate: optDate,
  dailyHours: z.coerce.number().min(0.5).max(24).optional(),
  dailyQuestionTarget: z.coerce.number().int().min(1).max(500).optional(),
  streak: z.coerce.number().int().min(0).max(3650).optional(),
  longestStreak: z.coerce.number().int().min(0).max(3650).optional(),
});

function parseIstDate(raw?: string): Date | undefined {
  if (!raw) return undefined;
  const d = new Date(`${raw}T09:00:00+05:30`);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, "Invalid date.");
  return d;
}

/** Corrects a student's details (including sample students), for example a mistyped phone number or school. */
export const PATCH = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const { source, id, name, email, phone: rawPhone, className, school, city, state, joinedAt, lastSeenAt, examDate, dailyHours, dailyQuestionTarget, streak, longestStreak } = await body(req, editSchema);
  await audit(admin, "student.edit", `${source}:${id}`);

  const normalized = normalizePhone(rawPhone);
  const samplePhoneOk = isSample(id) && /^\+910{8}\d{2}$/.test(rawPhone.trim());
  const phone = normalized ?? (samplePhoneOk ? rawPhone.trim() : null);
  if (!phone) throw new HttpError(400, "Enter a valid phone number");

  const other = source === "site" ? await db.siteStudent.findUnique({ where: { email } }) : await db.user.findUnique({ where: { email } });
  if (other && other.id !== id) throw new HttpError(409, "Another account already uses this email.");

  if (source === "site") {
    const createdAt = parseIstDate(joinedAt);
    const lastSeen = parseIstDate(lastSeenAt);
    const { count } = await db.siteStudent.updateMany({
      where: { id },
      data: {
        name,
        email,
        phone,
        className,
        school,
        city,
        state,
        ...(createdAt ? { createdAt } : {}),
        ...(lastSeen ? { lastSeenAt: lastSeen } : {}),
      },
    });
    if (!count) throw new HttpError(404, "Student not found.");
    return { ok: true };
  }

  const before = await db.user.findUnique({ where: { id }, select: { className: true } });
  const { count } = await db.user.updateMany({ where: { id, role: "STUDENT" }, data: { name, email, phone, className, school, city, state } });
  if (!count) throw new HttpError(404, "Student not found.");
  if (before?.className !== className) await rollFor(id, true);

  const hasProfileUpdate = examDate !== undefined || dailyHours !== undefined || dailyQuestionTarget !== undefined || streak !== undefined || longestStreak !== undefined;
  if (hasProfileUpdate) {
    const parsedExamDate = examDate === "" ? null : parseIstDate(examDate);
    await db.studentProfile.upsert({
      where: { userId: id },
      create: {
        userId: id,
        examDate: parsedExamDate ?? null,
        dailyHours: dailyHours ?? 6,
        dailyQuestionTarget: dailyQuestionTarget ?? 60,
        streak: streak ?? 0,
        longestStreak: longestStreak ?? 0,
      },
      update: {
        ...(examDate !== undefined ? { examDate: parsedExamDate ?? null } : {}),
        ...(dailyHours !== undefined ? { dailyHours } : {}),
        ...(dailyQuestionTarget !== undefined ? { dailyQuestionTarget } : {}),
        ...(streak !== undefined ? { streak } : {}),
        ...(longestStreak !== undefined ? { longestStreak } : {}),
      },
    });
  }
  return { ok: true };
});

/** Removes a student with all their results (for example when they or a parent ask). Admin accounts cannot be removed here. */
export const DELETE = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const { source, id } = z.object(ref).parse(Object.fromEntries(new URL(req.url).searchParams));
  const { count } = source === "site" ? await db.siteStudent.deleteMany({ where: { id } }) : await db.user.deleteMany({ where: { id, role: "STUDENT" } });
  if (!count) throw new HttpError(404, "Student not found.");
  await audit(admin, "student.delete", `${source}:${id}`);
  return { ok: true };
});
