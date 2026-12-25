import { ALL_QUESTIONS_WITH_MOCKS } from "@site/lib/data";
import { CommandCentre } from "./CommandCentre";

export const metadata = { title: "Command Centre" };

export default function HomePage() {
  return <CommandCentre qmeta={ALL_QUESTIONS_WITH_MOCKS.map((q) => [q.id, q.chapterName] as [string, string])} />;
}
