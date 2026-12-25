import { z } from "zod";
import { apiUser, HttpError } from "@/lib/auth";
import { handler } from "@/lib/api";
import { db } from "@/lib/db";
import { allResults, filterResults } from "@/lib/site-results";

// Quotes every cell and defuses spreadsheet formulas, because names come from the public.
const cell = (v: string | number) => { const s = String(v); return `"${(typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };

/** CSV of the filtered list */
export const GET = handler(async (req) => {
  await apiUser("ADMIN");
  const p = new URL(req.url).searchParams;
  const { rows } = await allResults();
  const list = filterResults(rows, { q: p.get("q") ?? "", exam: p.get("exam") ?? "", sort: p.get("sort") ?? "" });
  const head = ["Date", "Name", "Class", "School", "City / State", "Email", "Phone", "Exam", "Marks", "Maximum", "Correct", "Wrong", "Blank", "Minutes used"];
  const csv = [head, ...list.map((r) => [new Date(r.takenAt.getTime() + 5.5 * 3600_000).toISOString().slice(0, 16).replace("T", " "), r.name, r.className, r.school, r.place, r.email, r.phone, r.title, r.score, r.max, r.correct, r.incorrect, r.unattempted, Math.round(r.usedSec / 60)])].map((l) => l.map(cell).join(",")).join("\r\n");
  return new Response("\ufeff" + csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="jee-edge-100-results.csv"', "cache-control": "no-store" } });
});

/** Removes a public-site student and all their results (for example when they or a parent ask). */
export const DELETE = handler(async (req) => {
  await apiUser("ADMIN");
  const id = z.string().min(1).parse(new URL(req.url).searchParams.get("student"));
  const { count } = await db.siteStudent.deleteMany({ where: { id } });
  if (!count) throw new HttpError(404, "Student not found.");
  return { ok: true };
});
