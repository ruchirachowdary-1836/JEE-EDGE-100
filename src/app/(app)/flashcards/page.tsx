import Link from "next/link";
import type { CSSProperties } from "react";
import { Layers, Repeat } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { allCards } from "@/lib/cards";
import { PageHeader, ProgressBar, Tabs } from "@/components/ui";
import { SUBJECT_META } from "@/lib/utils";

export const metadata = { title: "Flashcards" };

export default async function FlashcardsPage({ searchParams }: { searchParams: { subject?: string } }) {
  const user = await requireUser();
  const [cards, subjects] = await Promise.all([
    allCards(user.id),
    db.subject.findMany({ orderBy: { order: "asc" }, include: { chapters: { where: { publishStatus: "PUBLISHED" }, orderBy: { order: "asc" }, select: { slug: true, name: true } } } }),
  ]);
  const active = subjects.find((s) => s.slug === searchParams.subject) ?? subjects[0];
  const decks = (active?.chapters ?? []).map((c) => {
    const mine = cards.filter((x) => x.chapterSlug === c.slug);
    const topics = [...new Map(mine.filter((x) => x.topicSlug).map((x) => [x.topicSlug!, x.topicName!])).entries()].map(([slug, name]) => ({ slug, name, n: mine.filter((x) => x.topicSlug === slug).length }));
    return { ...c, n: mine.length, mastered: mine.filter((x) => x.mark === "MASTERED").length, topics };
  }).filter((d) => d.n);
  const mastered = cards.filter((c) => c.mark === "MASTERED").length;
  return (
    <div>
      <PageHeader title="Flashcards" subtitle={`${cards.length} cards from your notes, formulas and reactions. You have mastered ${mastered}.`} actions={<Link href="/revision" className="btn-ghost"><Repeat size={16} /> Due for review</Link>} />
      <Tabs active={active?.slug ?? ""} tabs={subjects.map((s) => ({ key: s.slug, label: s.name, href: `/flashcards?subject=${s.slug}` }))} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {decks.map((d, i) => (
          <div key={d.slug} className="card card-lift fade-up flex flex-col p-5" style={{ "--i": Math.min(i, 9) } as CSSProperties}>
            <Link href={`/flashcards/${d.slug}`} className="block">
              <Layers size={20} style={{ color: SUBJECT_META[active!.slug]?.color }} />
              <h2 className="mt-2 font-display font-semibold">{d.name}</h2>
              <p className="muted mb-3 text-sm">{d.mastered} of {d.n} mastered</p>
              <ProgressBar value={Math.round((d.mastered / d.n) * 100)} color="bg-emerald-500" />
            </Link>
            {d.topics.length > 1 && <ul className="mt-4 flex flex-wrap gap-1.5">{d.topics.map((t) => <li key={t.slug}><Link href={`/flashcards/${d.slug}?topic=${t.slug}`} className="chip bg-[var(--surface-2)] hover:text-electric-600 dark:hover:text-electric-300">{t.name} ({t.n})</Link></li>)}</ul>}
          </div>
        ))}
      </div>
    </div>
  );
}
