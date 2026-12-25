import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { masteryFor } from "@/lib/learn";
import { PageHeader } from "@/components/ui";
import { QuizForm } from "./QuizForm";

export const metadata = { title: "Quiz Generator" };

export default async function Quiz() {
  const user = await requireUser();
  const [groups, topics, mastery] = await Promise.all([
    db.question.groupBy({ by: ["topicId", "difficulty", "type"], where: { publishStatus: "PUBLISHED", reserved: false, topicId: { not: null }, type: { in: ["MCQ", "NUMERICAL"] } }, _count: true }),
    db.topic.findMany({ where: { publishStatus: "PUBLISHED" }, orderBy: [{ chapter: { subject: { order: "asc" } } }, { chapter: { order: "asc" } }, { order: "asc" }], select: { id: true, slug: true, name: true, chapter: { select: { slug: true, name: true, subject: { select: { slug: true } } } } } }),
    masteryFor(user.id),
  ]);
  const weak = mastery.filter((t) => t.mastery.tries > 0 && t.mastery.score < 65).sort((a, b) => a.mastery.score - b.mastery.score).slice(0, 12).map((t) => t.slug);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Quiz Generator" subtitle="Choose what to practise and start a timed quiz." />
      <QuizForm weak={weak} topics={topics.map((t) => ({ slug: t.slug, name: t.name, chapter: t.chapter.slug, chapterName: t.chapter.name, subject: t.chapter.subject.slug, counts: groups.filter((g) => g.topicId === t.id).map((g) => ({ d: g.difficulty, t: g.type, n: g._count })) }))} />
    </div>
  );
}
