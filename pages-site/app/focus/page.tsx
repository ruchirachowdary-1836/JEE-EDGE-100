import { PageHeader } from "@/components/ui";
import { FocusTimer } from "./FocusTimer";

export const metadata = { title: "Focus Timer" };

export default function FocusPage() {
  return (
    <div>
      <PageHeader eyebrow="AIR 100 toolkit" title="Focus Timer" subtitle="Pomodoro and deep-work sessions per subject, with automatic breaks, daily hours and a 12-week study heatmap." />
      <FocusTimer />
    </div>
  );
}
