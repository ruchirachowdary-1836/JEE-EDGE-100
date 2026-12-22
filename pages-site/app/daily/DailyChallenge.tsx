"use client";

import { useMemo, useState } from "react";
import { Flame, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SiteQuestion } from "@site/lib/data";
import { useStudent, saveStudent, today, dayOf, seeded, DAY } from "@site/lib/student";
import { MiniQuestion } from "../_components/MiniQuestion";

const SUBJECTS = ["physics", "chemistry", "mathematics"];

function pickFor(day: string, pool: SiteQuestion[]) {
  const r = seeded(`daily-${day}`);
  return SUBJECTS.map((s) => { const p = pool.filter((q) => q.subject === s); return p[Math.floor(r() * p.length)].id; });
}

export function DailyChallenge({ questions }: { questions: SiteQuestion[] }) {
  const s = useStudent();
  const d = today();
  const ids = useMemo(() => pickFor(d, questions), [d, questions]);
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const [shown, setShown] = useState<number | null>(null);
  if (!s) return null;
  const rec = s.daily[d] ?? { ids, ok: [] };
  const step = rec.ok.length;
  const answer = (ok: boolean) => saveStudent((st) => {
    const cur = st.daily[d] ?? { ids, ok: [] };
    return { daily: { ...st.daily, [d]: { ids: cur.ids, ok: [...cur.ok, ok] } } };
  });
  const complete = (day: string) => (s.daily[day]?.ok.length ?? 0) >= 3;
  let streak = 0;
  for (let t = complete(d) ? Date.now() : Date.now() - DAY; complete(dayOf(t)); t -= DAY) streak++;
  const last14 = Array.from({ length: 14 }, (_, k) => dayOf(Date.now() - (13 - k) * DAY));
  const totalDone = Object.values(s.daily).filter((x) => x.ok.length >= 3).length;
  const perfect = Object.values(s.daily).filter((x) => x.ok.length >= 3 && x.ok.every(Boolean)).length;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-4">
        {shown === null && step >= 3 ? (
          <div className="card card-pad text-center">
            <Trophy className="mx-auto text-amber-500" size={36} />
            <div className="h2 mt-2">Today&apos;s challenge is done — {rec.ok.filter(Boolean).length}/3 correct</div>
            <p className="muted mt-1 text-sm">A new set of three unlocks at midnight (IST). Keep the streak alive tomorrow.</p>
          </div>
        ) : (
          <MiniQuestion key={rec.ids[shown ?? step]} q={byId.get(rec.ids[shown ?? step])!} label={`Question ${(shown ?? step) + 1} of 3`} onDone={shown === null ? (ok) => { setShown(step); answer(ok); } : undefined} />
        )}
        {shown !== null && <button className="btn-primary" onClick={() => setShown(null)}>{shown < 2 ? "Next question" : "See today's result"}</button>}
      </div>
      <div className="space-y-4">
        <div className="card card-pad">
          <div className="flex items-center gap-2"><Flame className="text-orange-500" /><span className="font-display text-3xl font-bold">{streak}</span><span className="muted text-sm">day streak</span></div>
          <div className="mt-3 grid grid-cols-7 gap-1">
            {last14.map((day) => {
              const x = s.daily[day];
              const n = x?.ok.filter(Boolean).length ?? 0;
              return <div key={day} title={`${day}: ${x ? `${n}/3` : "not taken"}`} className={cn("h-7 rounded-md text-center text-[10px] leading-7", !x || x.ok.length < 3 ? "bg-[var(--surface-2)]" : n === 3 ? "bg-emerald-500 text-white" : n >= 2 ? "bg-emerald-500/60 text-white" : "bg-amber-500/60 text-white")}>{day.slice(8)}</div>;
            })}
          </div>
          <div className="muted mt-3 text-xs">{totalDone} challenges completed · {perfect} perfect days</div>
        </div>
        <div className="card card-pad text-sm">
          <div className="h2 mb-1">How it works</div>
          <p className="muted">Three questions a day — Physics, Chemistry and Mathematics — picked from the level 1–5 bank. Everyone gets the same set on the same day. Wrong answers go straight to your Mistake Notebook.</p>
        </div>
      </div>
    </div>
  );
}
