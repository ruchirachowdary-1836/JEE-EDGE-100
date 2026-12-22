import { QUESTIONS } from "@site/lib/data";
import { CommandCentre } from "./CommandCentre";

export const metadata = { title: "Command Centre" };

export default function HomePage() {
  return <CommandCentre qmeta={QUESTIONS.map((q) => [q.id, q.chapterName] as [string, string])} />;
}
