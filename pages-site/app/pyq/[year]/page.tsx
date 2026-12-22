import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { QUESTIONS } from "@site/lib/data";
import { MOCK_PAPERS, paperByYear } from "@site/lib/mocks";
import { TimedTest } from "../../test/TimedTest";

export function generateStaticParams() { return MOCK_PAPERS.map((p) => ({ year: p.slug })); }
export function generateMetadata({ params }: { params: { year: string } }) { return { title: `JEE Main ${params.year} pattern mock` }; }

export default function PaperPage({ params }: { params: { year: string } }) {
  const paper = paperByYear(params.year);
  if (!paper) notFound();
  const set = new Set(paper.ids);
  const questions = QUESTIONS.filter((q) => set.has(q.id));
  return (
    <div>
      <PageHeader eyebrow={`Year-wise mock · ${paper.year}`} title={paper.title} subtitle={paper.patternShort} />
      <TimedTest questions={questions} chapters={[]} paper={{ slug: paper.slug, title: paper.title, pattern: paper.pattern, ids: paper.ids, durationSec: paper.durationSec, numericalCap: paper.numericalCap, maxMarks: paper.maxMarks }} />
    </div>
  );
}
