import { PageHeader } from "@/components/ui";
import { QUESTIONS } from "@site/lib/data";
import { MistakeNotebook } from "./MistakeNotebook";

export const metadata = { title: "Mistake Notebook" };

export default function MistakesPage() {
  return (
    <div>
      <PageHeader eyebrow="AIR 100 toolkit" title="Mistake Notebook" subtitle="Every wrong answer, collected automatically from practice, drills and mocks. Tag the cause, write the lesson and re-attempt until it moves to Fixed." />
      <MistakeNotebook questions={QUESTIONS} />
    </div>
  );
}
