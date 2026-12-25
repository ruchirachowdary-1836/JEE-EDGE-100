import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { ALL_QUESTIONS_WITH_MOCKS } from "@site/lib/data";
import { ALL_PAPERS, paperBySlug } from "@site/lib/mocks";
import { TimedTest } from "../../test/TimedTest";

export function generateStaticParams() { return ALL_PAPERS.map((p) => ({ year: p.slug })); }
export function generateMetadata({ params }: { params: { year: string } }) { return { title: paperBySlug(params.year)?.title ?? "Mock paper" }; }

export default function PaperPage({ params }: { params: { year: string } }) {
  const paper = paperBySlug(params.year);
  if (!paper) notFound();
  const set = new Set(paper.ids);
  const questions = ALL_QUESTIONS_WITH_MOCKS.filter((q) => set.has(q.id));
  return (
    <div>
      <PageHeader eyebrow={paper.year === 2027 ? "2027 full mock" : `Year-wise mock · ${paper.year}`} title={paper.title} subtitle={paper.patternShort} />
      <TimedTest questions={questions} chapters={[]} paper={{ slug: paper.slug, title: paper.title, pattern: paper.pattern, ids: paper.ids, durationSec: paper.durationSec, numericalCap: paper.numericalCap, maxMarks: paper.maxMarks }} />
    </div>
  );
}
