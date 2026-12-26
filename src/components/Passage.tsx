import { Rich } from "@/components/Rich";

/** The paragraph that a group of questions is about. */
export function Passage({ passage }: { passage?: { title: string; body: string } | null }) {
  if (!passage) return null;
  return <section aria-label="Paragraph for this question" className="mb-4 rounded-xl border-l-4 border-electric-500 bg-[var(--surface-2)] p-4"><h3 className="mb-1 text-sm font-semibold">Paragraph: {passage.title}</h3><Rich text={passage.body} className="text-[15px]" /></section>;
}
