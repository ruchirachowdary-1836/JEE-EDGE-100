"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Repeat, Shuffle } from "lucide-react";
import { FlipCard } from "@/components/FlipCard";
import { CountUp } from "@/components/motion";
import { ProgressBar } from "@/components/ui";
import type { DeckCard } from "@/lib/cards";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";

type Filter = "all" | "remaining" | "revision" | "mastered";

export function Deck({ cards: initial, topics, topic0 }: { cards: DeckCard[]; topics: { slug: string; name: string }[]; topic0: string }) {
  const [cards, setCards] = useState(initial);
  const [topic, setTopic] = useState(topic0);
  const [filter, setFilter] = useState<Filter>("all");
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffled, setShuffled] = useState(false);
  const [error, setError] = useState("");

  const deck = useMemo(() => cards.filter((c) => !topic || c.topicSlug === topic), [cards, topic]);
  const count = { all: deck.length, mastered: deck.filter((c) => c.mark === "MASTERED").length, revision: deck.filter((c) => c.mark === "REVISION").length, remaining: 0 };
  count.remaining = count.all - count.mastered;
  const list = deck.filter((c) => filter === "all" || (filter === "remaining" ? c.mark !== "MASTERED" : filter === "revision" ? c.mark === "REVISION" : c.mark === "MASTERED"));
  const at = Math.min(i, Math.max(0, list.length - 1)), card = list[at] as DeckCard | undefined;

  const go = (d: number) => { if (!list.length) return; setFlipped(false); setI((at + d + list.length) % list.length); };
  const shuffle = () => {
    setCards((cs) => {
      if (shuffled) { const pos = new Map(initial.map((c, n) => [c.type + c.id, n])); return [...cs].sort((a, b) => pos.get(a.type + a.id)! - pos.get(b.type + b.id)!); }
      const a = [...cs];
      for (let n = a.length - 1; n > 0; n--) { const k = Math.floor(Math.random() * (n + 1)); [a[n], a[k]] = [a[k], a[n]]; }
      return a;
    });
    setShuffled(!shuffled); setI(0); setFlipped(false);
  };
  const mark = async (m: "MASTERED" | "REVISION") => {
    if (!card) return;
    const before = card.mark, next = before === m ? null : m;
    const put = (v: DeckCard["mark"]) => setCards((cs) => cs.map((c) => (c.id === card.id && c.type === card.type ? { ...c, mark: v } : c)));
    put(next); setError(""); setFlipped(false);
    // in the full list, marking moves on; in a filtered list the card leaves and the next one takes its place
    if (next && filter === "all" && list.length > 1) setI((at + 1) % list.length);
    try { await api("/api/revision/review", { method: "PATCH", body: { cardType: card.type, itemId: card.id, mark: next } }); }
    catch (e) { put(before); setError((e as Error).message); }
  };

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input,select,textarea,button,a")) return;
    if (e.key === "ArrowRight") go(1); else if (e.key === "ArrowLeft") go(-1);
    else if (e.key === " ") { e.preventDefault(); setFlipped((f) => !f); }
  };
  useEffect(() => { const h = (e: KeyboardEvent) => keys.current(e); window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, []);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="card card-pad mb-5">
        <div className="mb-3 grid grid-cols-3 text-center">
          {([["mastered", "Mastered", "text-emerald-600 dark:text-emerald-400"], ["remaining", "Remaining", ""], ["revision", "For revision", "text-amber-600 dark:text-amber-400"]] as const).map(([k, l, cls]) => <div key={k}><div className={cn("font-display text-2xl font-bold", cls)}><CountUp value={count[k]} /></div><div className="muted text-xs">{l}</div></div>)}
        </div>
        <ProgressBar value={count.all ? Math.round((count.mastered / count.all) * 100) : 0} color="bg-emerald-500" />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {topics.length > 1 && <select className="input !w-auto max-w-full" aria-label="Topic" value={topic} onChange={(e) => { setTopic(e.target.value); setI(0); setFlipped(false); }}><option value="">All topics</option>{topics.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}</select>}
        <select className="input !w-auto" aria-label="Which cards" value={filter} onChange={(e) => { setFilter(e.target.value as Filter); setI(0); setFlipped(false); }}>
          <option value="all">All cards</option><option value="remaining">Not mastered</option><option value="revision">For revision</option><option value="mastered">Mastered</option>
        </select>
        <button className={cn("btn-ghost", shuffled && "!border-electric-500 !text-electric-600 dark:!text-electric-300")} onClick={shuffle} aria-pressed={shuffled}><Shuffle size={15} /> Shuffle</button>
        <span className="muted ml-auto text-sm tabular-nums">{list.length ? at + 1 : 0} of {list.length}</span>
      </div>

      {!card ? <div className="card card-pad py-14 text-center"><p className="h2">No cards here</p><p className="muted mt-1 text-sm">{filter === "remaining" && count.all ? "You have mastered every card in this deck." : "Choose another filter or topic."}</p></div> : (
        <>
          <FlipCard key={card.type + card.id} card={card} flipped={flipped} onFlip={() => setFlipped(!flipped)} />
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-[auto_1fr_1fr_auto]">
            <button className="btn-ghost order-1" onClick={() => go(-1)}><ChevronLeft size={16} /> Previous</button>
            <button className={cn("btn order-3 border border-amber-500 sm:order-2", card.mark === "REVISION" ? "bg-amber-400 text-slate-900" : "text-amber-700 dark:text-amber-300")} onClick={() => mark("REVISION")} aria-pressed={card.mark === "REVISION"}><Repeat size={15} /> For revision</button>
            <button className={cn("btn order-4 border border-emerald-600 sm:order-3", card.mark === "MASTERED" ? "bg-emerald-700 text-white" : "text-emerald-700 dark:text-emerald-300")} onClick={() => mark("MASTERED")} aria-pressed={card.mark === "MASTERED"}><Check size={15} /> Mastered</button>
            <button className="btn-ghost order-2 sm:order-4" onClick={() => go(1)}>Next <ChevronRight size={16} /></button>
          </div>
          <p className="muted mt-3 hidden text-center text-xs sm:block">Keyboard: Space turns the card, arrow keys move between cards.</p>
        </>
      )}
      {error && <p className="mt-3 text-center text-sm text-rose-500" role="alert">{error}</p>}
    </div>
  );
}
