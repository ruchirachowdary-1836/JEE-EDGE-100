import { PageHeader } from "@/components/ui";
import { QUESTIONS } from "@site/lib/data";
import { SpeedDrill } from "./SpeedDrill";

export const metadata = { title: "Speed Drill" };

export default function SpeedPage() {
  return (
    <div>
      <PageHeader eyebrow="AIR 100 toolkit" title="Speed Drill" subtitle="Rapid-fire rounds against a per-question countdown. Build the speed that leaves time for the paper's hardest questions." />
      <SpeedDrill questions={QUESTIONS.filter((q) => (q.type === "MCQ" || q.type === "NUMERICAL") && q.level <= 3)} />
    </div>
  );
}
