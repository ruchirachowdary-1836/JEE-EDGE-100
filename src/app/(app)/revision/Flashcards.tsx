"use client";

import { useMemo, useState } from "react";
import { PartyPopper } from "lucide-react";
import { FlipCard } from "@/components/FlipCard";
import type { DeckCard } from "@/lib/cards";
import { api } from "@/lib/client";
import { cn, SUBJECT_META } from "@/lib/utils";

const GRADES = [
  { g: 0, label: "Again", hint: "forgot", cls: "bg-rose-600 hover:bg-rose-700" },
  { g: 1, label: "Hard", hint: "struggled", cls: "bg-amber-700 hover:bg-amber-800" },
  { g: 2, label: "Good", hint: "recalled", cls: "bg-electric-600 hover:bg-electric-700" },
  { g: 3, label: "Easy", hint: "instant", cls: "bg-emerald-700 hover:bg-emerald-800" },
] as const;

export function Flashcards({ cards }: { cards: DeckCard[] }) {
  const [subject, setSubject] = useState("");
  const [includeAll, setIncludeAll] = useState(false);
  const queue0 = useMemo(() => cards.filter((c) => (includeAll || c.due) && (!subject || c.subject === subject)), [cards, includeAll, subject]);
  const [queue, setQueue] = useState<DeckCard[] | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(0);
  const [error, setError] = useState("");
  const q = queue ?? queue0;
  const card = q[0];
  const restart = () => { setQueue(null); setFlipped(false); };

  const grade = async (g: number) => {
    if (!card) return;
    setFlipped(false);
    setError("");
    const rest = q.slice(1);
    // "Again" puts the card back near the end of this session
    setQueue(g === 0 ? [...rest, card] : rest);
    if (g !== 0) setDone((d) => d + 1);
    await api("/api/revision/review", { body: { cardType: card.type, itemId: card.id, grade: g } }).catch((e) => setError(`That review was not saved: ${(e as Error).message}`));
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className="input !w-auto" aria-label="Subject" value={subject} onChange={(e) => { setSubject(e.target.value); restart(); }}>
          <option value="">All subjects</option>{Object.entries(SUBJECT_META).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="accent-electric-500" checked={includeAll} onChange={(e) => { setIncludeAll(e.target.checked); restart(); }} /> Include cards not yet due (cram mode)</label>
        <span className="muted ml-auto text-sm">{done} reviewed · {q.length} left</span>
      </div>
      {error && <p className="mb-3 text-sm text-rose-500" role="alert">{error}</p>}

      {!card ? (
        <div className="card card-pad flex flex-col items-center py-12 text-center">
          <PartyPopper className="mb-2 text-emerald-500" size={32} />
          <div className="h2">All caught up</div>
          <p className="muted text-sm">No cards are due right now. Come back later, or turn on cram mode.</p>
        </div>
      ) : (
        <>
          <FlipCard key={card.type + card.id} card={card} flipped={flipped} onFlip={() => setFlipped(!flipped)} />
          <div className={cn("mt-4 grid grid-cols-4 gap-2 transition", !flipped && "opacity-40")}>
            {GRADES.map((g) => (
              <button key={g.g} disabled={!flipped} onClick={() => grade(g.g)} className={cn("btn flex-col !gap-0 text-white", g.cls)}>
                {g.label}<span className="text-[11px] font-normal">{g.hint}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
