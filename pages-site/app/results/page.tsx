import { PageHeader } from "@/components/ui";
import { ALL_QUESTIONS_WITH_MOCKS } from "@site/lib/data";
import { toMeta } from "@site/lib/score";
import { MarksheetList } from "./MarksheetList";

export const metadata = { title: "My marksheets" };

export default function ResultsPage() {
  return (
    <div>
      <PageHeader eyebrow="Results" title="My marksheets" subtitle="A signed PDF marksheet for every exam you finish here: subject-wise marks, chapter analysis, time management and a preparation plan for the next seven days." />
      <MarksheetList questions={ALL_QUESTIONS_WITH_MOCKS.map(toMeta)} />
    </div>
  );
}
