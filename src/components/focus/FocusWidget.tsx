"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pause, Play, SkipForward } from "lucide-react";
import type { FocusView } from "@/lib/focus-server";
import { clock, hours, MODE_LABEL, useFocusTimer } from "./useFocusTimer";
import { TimerRing } from "./TimerRing";

export function FocusWidget({ initial }: { initial: FocusView }) {
  const router = useRouter();
  const { view, left, running, busy, error, act } = useFocusTimer(initial, (m) => { if (m === "FOCUS") router.refresh(); });
  const t = view.timer;
  return (
    <div className="card card-pad flex flex-col">
      <div className="mb-3 flex items-center justify-between"><h2 className="h2">Pomodoro Timer</h2><Link href="/focus" className="link shrink-0 whitespace-nowrap text-sm">Full timer</Link></div>
      <TimerRing fraction={Math.min(1, left / (t.durationSec * 1000))} rest={t.mode !== "FOCUS"} running={running} className="mx-auto aspect-square w-44">
        <div className="font-display text-4xl font-bold tabular-nums" role="timer" aria-label={`${MODE_LABEL[t.mode]}, ${clock(left)} left`}>{clock(left)}</div>
        <div className="muted text-xs font-semibold">{t.status === "PAUSED" ? "Paused" : MODE_LABEL[t.mode]}</div>
      </TimerRing>
      <div className="mt-4 flex justify-center gap-2">
        <button className="btn-primary" disabled={busy} onClick={() => act({ action: running ? "pause" : "start" })}>{running ? <><Pause size={15} /> Pause</> : <><Play size={15} /> {t.status === "PAUSED" ? "Resume" : "Start"}</>}</button>
        <button className="btn-ghost !px-3" disabled={busy} onClick={() => act({ action: "skip" })} aria-label="Skip to the next session" title="Skip"><SkipForward size={15} /></button>
      </div>
      <p className="muted mt-3 text-center text-xs">Today: {hours(view.today.seconds)} in {view.today.sessions} finished {view.today.sessions === 1 ? "session" : "sessions"}</p>
      {error && <p className="mt-2 text-center text-xs text-rose-500" role="alert">{error}</p>}
    </div>
  );
}
