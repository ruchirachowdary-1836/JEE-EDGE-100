import { PageHeader } from "@/components/ui";
import { DailyGoals } from "./DailyGoals";

export const metadata = { title: "Daily Goals" };

export default function GoalsPage() {
  return (
    <div>
      <PageHeader eyebrow="AIR 100 toolkit" title="Daily Goals" subtitle="Plan each day as small, checkable goals. Carry over what you missed and watch your weekly completion rate." />
      <DailyGoals />
    </div>
  );
}
