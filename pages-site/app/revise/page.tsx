import { PageHeader } from "@/components/ui";
import { CHAPTERS } from "@site/lib/data";
import { RevisionScheduler } from "./RevisionScheduler";

export const metadata = { title: "Revision Scheduler" };

export default function RevisePage() {
  return (
    <div>
      <PageHeader eyebrow="AIR 100 toolkit" title="Chapter Revision Scheduler" subtitle="Spaced revision of whole chapters on a 1 · 3 · 7 · 15 · 30-day ladder, so nothing you have finished fades before the exam." />
      <RevisionScheduler chapters={CHAPTERS.map((c) => ({ slug: c.slug, name: c.name, subject: c.subject }))} />
    </div>
  );
}
