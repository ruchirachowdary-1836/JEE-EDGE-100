"use client";

import { RotateCw } from "lucide-react";
import { Inline, Rich } from "@/components/Rich";
import type { DeckCard } from "@/lib/cards";
import { cn } from "@/lib/utils";

/** The 3D card. Clicking anywhere turns it; the button does the same for keyboards and screen readers. */
export function FlipCard({ card, flipped, onFlip }: { card: DeckCard; flipped: boolean; onFlip: () => void }) {
  const head = (side: string) => (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="muted">{card.frontSub}</span>
      <span className="flex shrink-0 gap-1">
        {card.mark === "MASTERED" && <span className="chip bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">mastered</span>}
        {card.mark === "REVISION" && <span className="chip bg-amber-500/10 text-amber-700 dark:text-amber-300">for revision</span>}
        <span className="chip bg-[var(--surface-2)]">{side}</span>
      </span>
    </div>
  );
  return (
    <div>
      <div className="flip card-lift rounded-2xl" onClick={() => { if (!window.getSelection()?.toString()) onFlip(); }}>
        <div className={cn("flip-inner cursor-pointer", flipped && "flipped")}>
          <div className="flip-face card card-pad flex min-h-[300px] flex-col" aria-hidden={flipped}>
            {head(card.label)}
            <div className="grid flex-1 place-items-center py-6 text-center font-display text-xl font-semibold sm:text-2xl"><div><Inline text={card.front} /></div></div>
          </div>
          <div className="flip-face back card card-pad flex min-h-[300px] flex-col !border-violet-500/50" aria-hidden={!flipped}>
            {head("answer")}
            <div className="flex flex-1 flex-col justify-center py-4"><Rich text={card.back} /></div>
          </div>
        </div>
      </div>
      <button type="button" className="btn-ghost mx-auto mt-3 flex" onClick={onFlip} aria-pressed={flipped}><RotateCw size={15} /> {flipped ? "Show question" : "Show answer"}</button>
    </div>
  );
}
