import "server-only";
import { unstable_cache } from "next/cache";
import { db } from "./db";

/** One published question from each subject for visitors to try on the home page. No other answer can be read without an account. */
export const sampleTest = unstable_cache(async () => {
  const subjects = await db.subject.findMany({ orderBy: { order: "asc" }, select: { id: true, name: true } });
  const list = await Promise.all(subjects.map((s) => db.question.findFirst({ where: { subjectId: s.id, publishStatus: "PUBLISHED", reserved: false, reviewStatus: "VERIFIED", type: "MCQ", level: 2, source: "PRACTICE" }, orderBy: { id: "asc" }, select: { id: true, statement: true, approxTimeSec: true, chapter: { select: { name: true } }, options: { orderBy: { order: "asc" }, select: { id: true, label: true, text: true } } } }).then((q) => q && { ...q, subject: s.name })));
  return list.filter((q) => q !== null);
}, ["landing-sample"], { revalidate: 3600 });
