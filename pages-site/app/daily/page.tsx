import { PageHeader } from "@/components/ui";
import { QUESTIONS } from "@site/lib/data";
import { DailyChallenge } from "./DailyChallenge";

export const metadata = { title: "Daily Challenge" };

export default function DailyPage() {
  return (
    <div>
      <PageHeader eyebrow="AIR 100 toolkit" title="Daily Challenge" subtitle="Three questions, every day, one per subject. Consistency beats intensity — protect your streak." />
      <DailyChallenge questions={QUESTIONS.filter((q) => (q.type === "MCQ" || q.type === "NUMERICAL") && q.level >= 2)} />
    </div>
  );
}
