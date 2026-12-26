import Link from "next/link";
import { Layers, Brain, FlaskConical, NotebookPen, Flame, Bookmark, FileText, LineChart } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, PageHeader } from "@/components/ui";
import { allCards, type DeckCard } from "@/lib/cards";
import { Flashcards } from "./Flashcards";
import { Panels } from "@/components/Panels";
import { istDay, startOfIstDay, SUBJECT_META } from "@/lib/utils";
import { chapterScores, masteryFor, topicRevisionDue } from "@/lib/learn";
import { reviewDaysFor } from "@/lib/review-days";

export const metadata = { title: "Revision Centre" };

export default async function RevisionPage({ searchParams }: { searchParams: { deck?: string; track?: string } }) {
  const user = await requireUser();
  const now = new Date();
  const [formulas, reactions, cards, mistakesDue, hardWrong, bookmarks, animations, chapters] = await Promise.all([
    db.formula.findMany({ where: { publishStatus: "PUBLISHED" }, select: { slug: true, name: true } }),
    db.namedReaction.findMany({ where: { publishStatus: "PUBLISHED" }, select: { slug: true, name: true } }),
    allCards(user.id),
    db.mistakeEntry.count({ where: { userId: user.id, resolved: false, nextReviewAt: { lte: now } } }),
    db.mistakeEntry.findMany({ where: { userId: user.id, resolved: false, question: { OR: [{ level: { gte: 4 } }, { difficulty: "HARD" }] } }, include: { question: { select: { id: true, topic: { select: { name: true } } } } }, take: 8 }),
    db.bookmark.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.animation.findMany({ where: { publishStatus: "PUBLISHED" }, select: { key: true, title: true } }),
    db.chapter.findMany({ where: { publishStatus: "PUBLISHED", syllabusStatus: "EXAMINABLE" }, orderBy: [{ planWeight: "desc" }, { order: "asc" }], include: { subject: true, topics: { select: { slug: true, name: true, note: { select: { publishStatus: true } } }, orderBy: { order: "asc" } } } }),
  ]);
  const bmTopics = await db.topic.findMany({ where: { id: { in: bookmarks.filter((b) => b.itemType === "TOPIC").map((b) => b.itemId) } }, select: { id: true, slug: true, name: true } });
  const topicById = new Map(bmTopics.map((t) => [t.id, t]));
  const deckCards: Record<string, DeckCard[]> = {
    FORMULA: cards.filter((c) => c.type === "FORMULA"), CONCEPT: cards.filter((c) => c.type === "CONCEPT"), REACTION: cards.filter((c) => c.type === "REACTION"),
    // cards from the notes join the review queue once the student has met them in a deck
    NOTE: cards.filter((c) => c.type === "NOTE" && !c.isNew),
  };
  const deck = searchParams.deck && deckCards[searchParams.deck] ? searchParams.deck : null;

  if (deck) {
    return (
      <div>
        <PageHeader eyebrow="Spaced repetition" title={`${deck === "FORMULA" ? "Formula" : deck === "CONCEPT" ? "Concept" : deck === "NOTE" ? "Notes" : "Reaction"} flashcards`} subtitle="Grade yourself honestly: cards you find hard come back sooner; easy ones are spaced out further." actions={<Link className="btn-ghost" href="/revision">Revision Centre</Link>} />
        <Flashcards cards={deckCards[deck]} />
      </div>
    );
  }

  const [mastery, gaps, cardDates, mistakeDates] = await Promise.all([
    masteryFor(user.id), reviewDaysFor(user.id),
    db.reviewCard.findMany({ where: { userId: user.id, lastReviewedAt: { not: null }, OR: [{ mark: null }, { mark: "REVISION" }] }, select: { dueAt: true } }),
    db.mistakeEntry.findMany({ where: { userId: user.id, resolved: false }, select: { nextReviewAt: true } }),
  ]);
  const scores = chapterScores(mastery), today = istDay();
  // anything overdue counts as today
  const on = (at: Date) => { const d = istDay(at); return d < today ? today : d; };
  const ahead = Array.from({ length: 14 }, (_, i) => {
    const at = new Date(startOfIstDay().getTime() + i * 86400_000), day = istDay(at);
    return { day, label: at.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" }), cards: cardDates.filter((c) => on(c.dueAt) === day).length, mistakes: mistakeDates.filter((m) => on(m.nextReviewAt) === day).length, topics: mastery.filter((t) => { const due = topicRevisionDue(t, gaps); return due && on(due) === day; }).slice(0, 4) };
  });

  // exam priority: heavy chapters, low score, already started
  const priority = [...scores.values()].filter((c) => c.tried > 0 || c.topics.some((t) => t.notesDone)).map((c) => ({ ...c, need: Math.round((c.planWeight * (100 - c.score)) / 5) })).sort((a, b) => b.need - a.need).slice(0, 6);
  const start = startOfIstDay(), late = cardDates.filter((c) => c.dueAt < start).length, lateSlips = mistakeDates.filter((m) => m.nextReviewAt < start).length, lateTopics = mastery.filter((t) => { const due = topicRevisionDue(t, gaps); return due && due < start; }).length;
  const week = ahead.slice(0, 7).reduce((a, d) => a + d.cards + d.mistakes + d.topics.length, 0), t0 = ahead[0];

  // Revision tracks built from chapter planning priority; topics with notes link to their revision sheet.
  const topicsWithNotes = chapters.flatMap((c) => c.topics.filter((t) => t.note?.publishStatus === "PUBLISHED").map((t) => ({ ...t, chapter: c.name, subject: c.subject.slug })));
  const bySubject = (s: string) => chapters.filter((c) => c.subject.slug === s);
  const tracks = {
    "1": [{ day: 1, items: ["Clear all due formula flashcards", "Re-attempt every mistake due today", ...chapters.filter((c) => c.planWeight >= 5).map((c) => `Skim summary + formulas: ${c.name}`)] }],
    "3": ["physics", "chemistry", "mathematics"].map((s, i) => ({ day: i + 1, items: [`${SUBJECT_META[s].name}: formula flashcards for the whole subject`, ...bySubject(s).filter((c) => c.planWeight >= 4).map((c) => `Quick revision: ${c.name}`), "Mistake notebook — this subject"] })),
    "30": Array.from({ length: 30 }, (_, d) => {
      const day = d + 1, left = 30 - day, order = [...chapters].sort((a, b) => (scores.get(a.slug)?.score ?? 0) / a.planWeight - (scores.get(b.slug)?.score ?? 0) / b.planWeight);
      const per = Math.ceil(order.length / 20), study = Math.floor(d - Math.floor(d / 4)); // every fourth day is a paper
      return { day, items: left === 0 ? ["Formula sheets only, then rest"] : left <= 2 ? ["Mistake notebook and formula cards", "No new chapters"] : day % 4 === 0 ? ["Full paper at your exam's hour", "Go through every wrong and blank answer", "Mistakes due today"] : [...order.slice(study * per, (study + 1) * per).map((c) => `${SUBJECT_META[c.subject.slug].name}: ${c.name}`), ...(study * per >= order.length ? ["Your weakest topics from the Learning Path"] : []), "Cards and mistakes due today"] };
    }),
    "7": Array.from({ length: 7 }, (_, d) => ({ day: d + 1, items: d === 6 ? ["Light day: formula sheets only", "Exam strategy and timing checkpoints", "Sleep early"] : chapters.filter((_, i) => i % 6 === d).map((c) => `${SUBJECT_META[c.subject.slug].name} · ${c.name}`) })),
  };
  const track = (searchParams.track ?? "") as keyof typeof tracks;

  const deckTiles = [
    { key: "FORMULA", label: "Formula flashcards", icon: Layers, n: deckCards.FORMULA.length, due: deckCards.FORMULA.filter((c) => c.due).length },
    { key: "CONCEPT", label: "Concept flashcards", icon: Brain, n: deckCards.CONCEPT.length, due: deckCards.CONCEPT.filter((c) => c.due).length },
    { key: "REACTION", label: "Reaction flashcards", icon: FlaskConical, n: deckCards.REACTION.length, due: deckCards.REACTION.filter((c) => c.due).length },
    { key: "NOTE", label: "Started from decks", icon: NotebookPen, n: deckCards.NOTE.length, due: deckCards.NOTE.filter((c) => c.due).length },
  ];

  return (
    <div>
      <PageHeader title="Revision Centre" subtitle="Start with the cards that are due. They come back just before you would forget them." actions={<><Link href="/path" className="btn-ghost">Weak topics</Link><Link href="/flashcards" className="btn-primary"><Layers size={16} /> Browse all decks</Link></>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {deckTiles.map((d) => (
          <Link key={d.key} href={`/revision?deck=${d.key}`} className="card card-pad card-lift block">
            <d.icon className="mb-2 text-electric-500" />
            <div className="font-display font-semibold">{d.label}</div>
            <div className="muted text-sm">{d.n} cards · <span className="font-semibold text-amber-500">{d.due} due</span></div>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card><h2 className="h2 mb-3">What is waiting</h2><dl className="space-y-3 text-sm">{([["Overdue from earlier days", late + lateSlips + lateTopics], ["Due by the end of today", t0.cards + t0.mistakes + t0.topics.length], ["Due in the next 7 days", week]] as const).map(([k, n]) => <div key={k} className="flex justify-between gap-3"><dt>{k}</dt><dd className="font-display text-lg font-bold">{n}</dd></div>)}</dl><p className="muted mt-3 text-xs">Clear overdue mistakes first, then cards. Today&apos;s number includes the overdue ones.</p>{lateSlips > 0 && <Link href="/mistakes" className="btn-primary mt-3">Start with {lateSlips} {lateSlips === 1 ? "mistake" : "mistakes"}</Link>}</Card>
        <Card className="lg:col-span-2"><h2 className="h2">Revise these for the exam</h2><p className="muted mb-3 text-sm">Chapters you have started, ordered by planning weight and how far the score is from full.</p>{priority.length ? <ul className="grid gap-2 sm:grid-cols-2">{priority.map((c) => <li key={c.slug}><Link href={`/chapter/${c.slug}`} className="flex justify-between gap-3 rounded-xl border border-[var(--border)] p-3 text-sm transition hover:border-electric-500"><span className="font-semibold">{c.name}</span><span className="muted shrink-0">score {c.score}, weight {c.planWeight} of 5</span></Link></li>)}</ul> : <p className="muted text-sm">Chapters appear here once you study or practise them.</p>}</Card>
      </div>

      <Card className="mt-6">
        <h2 className="h2">Your next two weeks</h2>
        <p className="muted mb-4 text-sm">What comes back, and when. <Link href="/settings" className="link">Change the gaps</Link></p>
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">{ahead.map((d, i) => <li key={d.day} className={`min-h-24 rounded-xl border p-3 text-xs ${i === 0 ? "border-electric-500 bg-electric-500/10" : "border-[var(--border)]"}`}><div className="mb-1 font-semibold">{i === 0 ? "Today" : d.label}</div>{d.cards > 0 && <div>{d.cards} {d.cards === 1 ? "card" : "cards"}</div>}{d.mistakes > 0 && <div>{d.mistakes} {d.mistakes === 1 ? "mistake" : "mistakes"}</div>}{d.topics.map((t) => <Link key={t.slug} href={`/path/${t.slug}`} className="link block truncate">{t.name}</Link>)}{!d.cards && !d.mistakes && !d.topics.length && <span className="muted">Nothing due</span>}</li>)}</ol>
      </Card>

      <div className="mt-8">
        <Panels label="More ways to revise" initial={track && tracks[track] ? "tracks" : undefined} panels={[
          { key: "mistakes", label: "Mistakes and bookmarks", content: <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="h2 mb-3 flex items-center gap-2"><NotebookPen size={18} className="text-rose-500" /> Incorrect & difficult</h2>
          <Link href="/mistakes" className="flex justify-between rounded-lg p-2 text-sm hover:bg-[var(--surface-2)]"><span>Mistakes due for re-attempt</span><strong>{mistakesDue}</strong></Link>
          <Link href="/pyq?status=incorrect" className="flex justify-between rounded-lg p-2 text-sm hover:bg-[var(--surface-2)]"><span>Incorrect PYQs</span><span>→</span></Link>
          <div className="mt-2 text-xs font-bold uppercase">Difficult questions you got wrong</div>
          {hardWrong.length ? hardWrong.map((m) => <Link key={m.id} className="link block py-1 text-sm" href={`/q/${m.question.id}`}>{m.question.topic?.name ?? "Question"}</Link>) : <p className="muted text-sm">None — good.</p>}
        </Card>
        <Card>
          <h2 className="h2 mb-3 flex items-center gap-2"><Bookmark size={18} className="text-electric-500" /> Personal bookmarks</h2>
          {bookmarks.length === 0 && <p className="muted text-sm">Bookmark topics, formulas and questions to collect them here.</p>}
          <ul className="space-y-1 text-sm">
            {bookmarks.map((b) => (
              <li key={b.id}>
                <Link className="link" href={b.itemType === "FORMULA" ? `/formulas/${b.itemId}` : b.itemType === "QUESTION" ? `/q/${b.itemId}` : b.itemType === "REACTION" ? `/chemistry?tab=reactions#${b.itemId}` : `/topic/${topicById.get(b.itemId)?.slug ?? ""}`}>
                  {b.itemType.toLowerCase()}: {b.itemType === "FORMULA" ? formulas.find((f) => f.slug === b.itemId)?.name ?? b.itemId : b.itemType === "TOPIC" ? topicById.get(b.itemId)?.name ?? "topic" : b.itemType === "REACTION" ? reactions.find((r) => r.slug === b.itemId)?.name ?? "reaction" : "question"}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
          </div> },
          { key: "tracks", label: "Revision tracks", content: <>
        <Card>
          <h2 className="h2 mb-3 flex items-center gap-2"><Flame size={18} className="text-orange-500" /> Revision tracks</h2>
          <div className="flex gap-2">
            {(["1", "3", "7", "30"] as const).map((k) => <Link key={k} href={`/revision?track=${k}`} className={`btn-ghost flex-1 ${track === k ? "!border-electric-500 !text-electric-500" : ""}`}>{k}-day</Link>)}
          </div>
          <p className="muted mt-2 text-xs">The 30-day track starts with chapters that carry more weight and where your score is lowest. The 7-day track covers every chapter once.</p>
        </Card>
      {track && tracks[track] && (
        <Card className="mt-6">
          <h2 className="h2 mb-3">{track === "30" ? "Last 30 days" : track === "7" ? "Last 7 days" : `${track}-day revision track`}</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {tracks[track].map((d) => (
              <div key={d.day} className="rounded-xl border border-[var(--border)] p-3">
                <div className="mb-2 text-xs font-bold uppercase text-electric-500">Day {d.day}</div>
                <ul className="ml-4 list-disc space-y-1 text-sm">{d.items.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            ))}
          </div>
        </Card>
      )}
          </> },
          { key: "sheets", label: "Summary sheets and graphs", content: <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="h2 mb-3 flex items-center gap-2"><FileText size={18} className="text-violet-500" /> Chapter summary sheets</h2>
          {topicsWithNotes.length === 0 ? <p className="muted text-sm">No published notes yet.</p> : (
            <ul className="space-y-1 text-sm">{topicsWithNotes.map((t) => <li key={t.slug} className="flex justify-between"><Link className="link" href={`/topic/${t.slug}/sheet`}>{t.name}</Link><span className="muted text-xs">{t.chapter}</span></li>)}</ul>
          )}
        </Card>
        <Card>
          <h2 className="h2 mb-3 flex items-center gap-2"><LineChart size={18} className="text-emerald-500" /> Important graphs & diagrams</h2>
          <ul className="grid gap-1 text-sm sm:grid-cols-2">{animations.map((a) => <li key={a.key}><Link className="link" href={`/studio/${a.key}`}>{a.title}</Link></li>)}</ul>
          <div className="mt-4 text-xs font-bold uppercase">High-priority chapters (planning weight 5)</div>
          <div className="mt-1 flex flex-wrap gap-1">{chapters.filter((c) => c.planWeight >= 5).map((c) => <Link key={c.id} href={`/chapter/${c.slug}`} className="chip bg-[var(--surface-2)] hover:bg-electric-500/10">{c.name}</Link>)}</div>
        </Card>
          </div> },
        ]} />
      </div>
    </div>
  );
}
