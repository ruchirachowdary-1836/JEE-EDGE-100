import { apiUser } from "@/lib/auth";
import { handler } from "@/lib/api";
import { csvResponse, istStamp } from "@/lib/csv";
import { isSample } from "@/lib/sample";
import { allResults, filterResults } from "@/lib/site-results";

/** CSV of the filtered list */
export const GET = handler(async (req) => {
  await apiUser("ADMIN");
  const p = new URL(req.url).searchParams;
  const { rows } = await allResults();
  const list = filterResults(rows, { q: p.get("q") ?? "", exam: p.get("exam") ?? "", sort: p.get("sort") ?? "" });
  const head = ["Date", "Name", "Class", "School", "City / State", "Email", "Phone", "Exam", "Marks", "Maximum", "Correct", "Wrong", "Blank", "Minutes used", "Record"];
  return csvResponse([head, ...list.map((r) => [istStamp(r.takenAt), r.name, r.className, r.school, r.place, r.email, r.phone, r.title, r.score, r.max, r.correct, r.incorrect, r.unattempted, Math.round(r.usedSec / 60), isSample(r.id) ? "Sample (invented)" : "Real"])], "jee-edge-100-results.csv");
});
