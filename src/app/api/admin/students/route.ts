import { z } from "zod";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { csvResponse, istStamp } from "@/lib/csv";
import { db } from "@/lib/db";
import { phoneSchema } from "@/lib/phone";
import { isSample } from "@/lib/sample";
import { allStudents, filterStudents } from "@/lib/site-results";

/** CSV of the filtered list */
export const GET = handler(async (req) => {
  await apiUser("ADMIN");
  const p = new URL(req.url).searchParams;
  const list = filterStudents(await allStudents(), { q: p.get("q") ?? "", show: p.get("show") ?? "", sort: p.get("sort") ?? "" });
  const head = ["Name", "Email", "Phone", "Class", "School", "City / State", "Joined", "Exams", "Average %", "Best %", "Last exam"];
  return csvResponse([head, ...list.map((s) => [s.name, s.email, s.phone, s.className, s.school, s.place, istStamp(s.joinedAt), s.exams, s.average ?? "", s.best ?? "", s.lastExamAt ? istStamp(s.lastExamAt) : ""])], "jee-edge-100-students.csv");
});

const ref = { source: z.enum(["site", "app"]), id: z.string().min(1) };
const str = (max: number) => z.string().trim().max(max).default("");
const editSchema = z.object({ ...ref, name: z.string().trim().min(2).max(60), email: z.string().trim().toLowerCase().email().max(120), phone: phoneSchema, className: str(30), school: str(100), city: str(60), state: str(60) });

/** Corrects a student's details, for example a mistyped phone number that keeps them from signing in. */
export const PATCH = handler(async (req) => {
  await apiUser("ADMIN");
  const { source, id, name, email, phone, ...more } = await body(req, editSchema);
  if (isSample(id)) throw new HttpError(400, "Sample students cannot be edited, because their marks are invented. You can delete them.");
  const other = source === "site" ? await db.siteStudent.findUnique({ where: { email } }) : await db.user.findUnique({ where: { email } });
  if (other && other.id !== id) throw new HttpError(409, "Another account already uses this email.");
  const { count } = source === "site"
    ? await db.siteStudent.updateMany({ where: { id }, data: { name, email, phone, ...more } })
    : await db.user.updateMany({ where: { id, role: "STUDENT" }, data: { name, email, phone } });
  if (!count) throw new HttpError(404, "Student not found.");
  return { ok: true };
});

/** Removes a student with all their results (for example when they or a parent ask). Admin accounts cannot be removed here. */
export const DELETE = handler(async (req) => {
  await apiUser("ADMIN");
  const { source, id } = z.object(ref).parse(Object.fromEntries(new URL(req.url).searchParams));
  const { count } = source === "site" ? await db.siteStudent.deleteMany({ where: { id } }) : await db.user.deleteMany({ where: { id, role: "STUDENT" } });
  if (!count) throw new HttpError(404, "Student not found.");
  return { ok: true };
});
