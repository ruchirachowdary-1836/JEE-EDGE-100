"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Empty } from "@/components/ui";
import { SUBJECT_META } from "@/lib/utils";
import { load, type TestRec } from "@site/lib/progress";
import type { QMeta } from "@site/lib/score";
import { MarksheetButton } from "../_components/MarksheetButton";

export function MarksheetList({ questions }: { questions: QMeta[] }) {
  const meta = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const [tests, setTests] = useState<TestRec[] | null>(null);
  useEffect(() => setTests([...load().tests].reverse()), []);
  if (!tests) return null;
  if (!tests.length) return <Empty title="No exams finished yet" action={<Link href="/pyq" className="btn-primary">Take a full mock</Link>}>Your marksheet appears here as soon as you submit a paper or a timed test.</Empty>;
  return (
    <ul className="space-y-3">
      {tests.map((t) => (
        <li key={t.id} className="card card-pad flex flex-wrap items-center gap-4">
          <div className="min-w-[12rem] flex-1">
            <div className="font-semibold">{t.title}</div>
            <div className="muted text-sm">{new Date(t.t).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })} · {t.correct} correct, {t.incorrect} wrong, {t.unattempted} blank</div>
            <div className="mt-1 flex flex-wrap gap-3 text-xs">{Object.entries(t.perSubject).map(([s, v]) => <span key={s} style={{ color: SUBJECT_META[s]?.color }} className="font-semibold">{SUBJECT_META[s]?.name} {v.score}/{v.max}</span>)}</div>
          </div>
          <div className="font-display text-2xl font-bold">{t.score}<span className="muted text-base">/{t.max}</span></div>
          <MarksheetButton rec={t} meta={meta} className="btn-ghost" label="Marksheet PDF" />
        </li>
      ))}
    </ul>
  );
}
