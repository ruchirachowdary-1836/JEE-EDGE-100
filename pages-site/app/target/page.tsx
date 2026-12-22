import { PageHeader } from "@/components/ui";
import { TargetTracker } from "./TargetTracker";

export const metadata = { title: "AIR 100 Target Tracker" };

export default function TargetPage() {
  return (
    <div>
      <PageHeader eyebrow="AIR 100 toolkit" title="AIR 100 Target Tracker" subtitle="Set a target score and subject split. Every full-length mock is plotted against it so you always know the exact gap you need to close." />
      <TargetTracker />
    </div>
  );
}
