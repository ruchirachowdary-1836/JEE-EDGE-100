"use client";

import { useState } from "react";
import { QuestionCard, type CardQuestion } from "@/components/QuestionCard";
import { cn } from "@/lib/utils";

/** One question at a time. Only the first answer to each counts. */
export function ChallengeSet({ items, ends }: { items: { question: CardQuestion; answer: boolean | null }[]; ends: string }) {
  const [got, setGot] = useState<(boolean | null)[]>(items.map((i) => i.answer));
  const open = items.findIndex((i) => i.answer === null);
  const [at, setAt] = useState(open < 0 ? 0 : open);
  if (!items.length) return <p className="muted text-sm">There are not enough questions for a challenge yet.</p>;
  const done = got.filter((g) => g !== null).length;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">{items.map((x, i) => <button key={x.question.id} onClick={() => setAt(i)} aria-label={`Question ${i + 1}${got[i] === null ? "" : got[i] ? ", right" : ", wrong"}`} aria-current={i === at} className={cn("grid h-11 w-11 place-items-center rounded-xl border text-sm font-bold transition active:scale-90", got[i] === null ? "border-[var(--border)]" : got[i] ? "border-emerald-500 bg-emerald-500/15" : "border-rose-500 bg-rose-500/15", i === at && "ring-2 ring-electric-400")}>{i + 1}</button>)}<span className="muted ml-auto text-sm" role="status">{done === items.length ? `Finished: ${got.filter(Boolean).length} of ${items.length} right. ` : ""}{ends}</span></div>
      <QuestionCard key={items[at].question.id} q={items[at].question} index={at} context="CHALLENGE" bookmarked={false} lastResult={got[at]} onAnswered={(r) => setGot((g) => g.map((v, i) => (i === at && v === null ? r.isCorrect : v)))} />
    </div>
  );
}
