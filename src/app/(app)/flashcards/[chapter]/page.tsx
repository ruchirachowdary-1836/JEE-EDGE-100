import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { allCards } from "@/lib/cards";
import { Empty, PageHeader } from "@/components/ui";
import { Deck } from "./Deck";

export const metadata = { title: "Flashcard deck" };

export default async function DeckPage({ params, searchParams }: { params: { chapter: string }; searchParams: { topic?: string } }) {
  const user = await requireUser();
  const chapter = await db.chapter.findFirst({ where: { slug: params.chapter, publishStatus: "PUBLISHED" }, include: { subject: true } });
  if (!chapter) notFound();
  const cards = await allCards(user.id, chapter.slug);
  const topics = [...new Map(cards.filter((c) => c.topicSlug).map((c) => [c.topicSlug!, { slug: c.topicSlug!, name: c.topicName! }])).values()];
  return (
    <div>
      <PageHeader eyebrow={`${chapter.subject.name} flashcards`} title={chapter.name} actions={<><Link href={`/chapter/${chapter.slug}`} className="btn-ghost">Chapter</Link><Link href={`/flashcards?subject=${chapter.subject.slug}`} className="btn-ghost">All decks</Link></>} />
      {cards.length ? <Deck cards={cards} topics={topics} topic0={topics.some((t) => t.slug === searchParams.topic) ? searchParams.topic! : ""} /> : <Empty title="No flashcards in this chapter yet" />}
    </div>
  );
}
