import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { chapterOptions } from "../chapters";
import { CardManager } from "./CardManager";

export const metadata = { title: "Admin · Flashcards" };

export default async function AdminFlashcards() {
  await requireUser("ADMIN");
  const [rows, chapters] = await Promise.all([
    db.conceptCard.findMany({ orderBy: [{ chapter: { subject: { order: "asc" } } }, { chapter: { order: "asc" } }], include: { chapter: { select: { name: true } } } }),
    chapterOptions(),
  ]);
  return (
    <div>
      <PageHeader title="Flashcards" subtitle={<>Cards you write here join the deck of their chapter. Formula cards come from <Link href="/admin/formulas" className="link">formulas</Link>, and definition and misconception cards are made from the <Link href="/admin/syllabus" className="link">notes</Link>, so edit those there.</>} />
      <CardManager chapters={chapters} rows={rows.map((r) => ({ id: r.id, front: r.front, back: r.back, chapterId: r.chapterId, topicId: r.topicId, chapter: r.chapter.name, publishStatus: r.publishStatus, reviewStatus: r.reviewStatus }))} />
    </div>
  );
}
