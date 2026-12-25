import "server-only";
import { db } from "@/lib/db";

export async function chapterOptions() {
  const rows = await db.chapter.findMany({ orderBy: [{ subject: { order: "asc" } }, { order: "asc" }], select: { id: true, name: true, subject: { select: { name: true } }, topics: { orderBy: { order: "asc" }, select: { id: true, name: true } } } });
  return rows.map((c) => ({ id: c.id, name: c.name, subject: c.subject.name, topics: c.topics }));
}
