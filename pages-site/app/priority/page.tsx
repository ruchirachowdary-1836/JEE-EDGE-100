import { PageHeader } from "@/components/ui";
import { CHAPTERS, ALL_QUESTIONS_WITH_MOCKS } from "@site/lib/data";
import { PriorityMatrix } from "./PriorityMatrix";

export const metadata = { title: "Priority Matrix" };

export default function PriorityPage() {
  const chapters = CHAPTERS.map((c) => ({
    slug: c.slug, name: c.name, subject: c.subject, weight: c.planWeight,
    qids: ALL_QUESTIONS_WITH_MOCKS.filter((q) => q.chapterSlug === c.slug).map((q) => q.id),
    topics: c.topics.map((t) => t.slug),
  }));
  return (
    <div>
      <PageHeader eyebrow="AIR 100 toolkit" title="Chapter Priority Matrix" subtitle="Chapter weightage × your own accuracy and coverage. Toppers don't study everything equally — they fix high-weightage weak chapters first." />
      <PriorityMatrix chapters={chapters} />
    </div>
  );
}
