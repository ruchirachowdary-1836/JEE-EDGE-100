"use client";

import { useEffect, useRef, useState } from "react";
import { BellOff, BellRing, Expand, Pause, Play, RotateCcw, Shrink, SkipForward } from "lucide-react";
import type { FocusView } from "@/lib/focus-server";
import { XP } from "@/lib/xp";
import { clock, hours, MODE_LABEL, useFocusTimer } from "@/components/focus/useFocusTimer";
import { TimerRing } from "@/components/focus/TimerRing";
import { Wallpaper } from "@/components/Wallpaper";
import { Check, Confetti, CountUp } from "@/components/motion";
import { ProgressBar } from "@/components/ui";
import { cn } from "@/lib/utils";

const MODES = ["FOCUS", "SHORT", "LONG"] as const;

export function FocusRoom({ initial, goalMin }: { initial: FocusView; goalMin: number }) {
  const [party, setParty] = useState<{ n: number; min: number } | null>(null);
  const planned = useRef(initial.timer.durationSec);
  const { view, left, running, busy, error, act } = useFocusTimer(initial, (mode) => {
    if (mode === "FOCUS") setParty((p) => ({ n: (p?.n ?? 0) + 1, min: Math.round(planned.current / 60) }));
  });
  const t = view.timer, rest = t.mode !== "FOCUS";
  if (running) planned.current = t.durationSec;
  const room = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  useEffect(() => { if (!party) return; const id = setTimeout(() => setParty(null), 6000); return () => clearTimeout(id); }, [party]);
  useEffect(() => {
    const before = document.title;
    if (running) document.title = `${clock(left)} · ${MODE_LABEL[t.mode]}`;
    return () => { document.title = before; };
  }, [left, running, t.mode]);

  const toggleFull = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void room.current?.requestFullscreen?.().catch(() => {}); };
  const saveSettings = (patch: Partial<typeof t>) => act({ action: "settings", focusMin: t.focusMin, shortMin: t.shortMin, longMin: t.longMin, longEvery: t.longEvery, autoStart: t.autoStart, sound: t.sound, ...patch });
  const switchTo = (m: (typeof MODES)[number]) => {
    if (m === t.mode) return;
    if (t.status !== "IDLE" && !confirm("Stop the current session and switch?")) return;
    void act({ action: "mode", mode: m });
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div ref={room} className={cn("relative isolate flex flex-col items-center justify-center overflow-hidden", full ? "h-screen bg-[var(--bg)] p-6" : "min-h-[560px] rounded-2xl border border-[var(--border)] px-4 py-8")}>
        {/* contained here so it also shows in full screen */}
        <div className="absolute inset-0 -z-10 [&>.wall]:absolute"><Wallpaper key={rest ? "rest" : "focus"} variant={rest ? "rest" : "focus"} /></div>
        <div className="absolute right-3 top-3 flex gap-1">
          <button className="btn-ghost !px-2.5" onClick={() => saveSettings({ sound: !t.sound })} aria-pressed={t.sound} aria-label="Sound when a session ends" title={t.sound ? "Sound on" : "Sound off"}>{t.sound ? <BellRing size={16} /> : <BellOff size={16} />}</button>
          <button className="btn-ghost !px-2.5" onClick={toggleFull} aria-label={full ? "Leave full screen" : "Full screen"} title={full ? "Leave full screen" : "Full screen"}>{full ? <Shrink size={16} /> : <Expand size={16} />}</button>
        </div>

        <div className="mt-8 flex gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1" role="group" aria-label="Timer mode">
          {MODES.map((m) => <button key={m} onClick={() => switchTo(m)} aria-pressed={t.mode === m} className={cn("rounded-lg px-3 py-1.5 text-sm font-semibold transition", t.mode === m ? (m === "FOCUS" ? "bg-electric-600 text-white" : "bg-emerald-700 text-white") : "muted hover:text-[var(--text)]")}>{MODE_LABEL[m]}</button>)}
        </div>

        <TimerRing fraction={Math.min(1, left / (t.durationSec * 1000))} rest={rest} running={running} className="my-8 aspect-square w-[min(78vw,340px)]">
          {party ? <div className="pop flex flex-col items-center text-emerald-500"><Check key={party.n} size={84} /><div className="mt-2 font-display text-lg font-bold">Session complete</div><div className="text-sm font-semibold">+{party.min * XP.focusMinute} XP</div></div> : (
            <>
              <div className="font-display text-6xl font-bold tabular-nums sm:text-7xl" role="timer" aria-label={`${MODE_LABEL[t.mode]}, ${clock(left)} left`}>{clock(left)}</div>
              <div className="muted mt-1 text-sm font-semibold">{t.status === "PAUSED" ? "Paused" : MODE_LABEL[t.mode]}</div>
            </>
          )}
        </TimerRing>
        {party && <Confetti key={party.n} />}
        <span className="sr-only" role="status">{party ? "Focus session complete" : ""}</span>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button className="btn-ghost" disabled={busy || t.status === "IDLE"} onClick={() => act({ action: "reset" })}><RotateCcw size={16} /> Reset</button>
          <button className="btn-primary min-w-[8.5rem] !py-3 text-base" disabled={busy} onClick={() => act({ action: running ? "pause" : "start" })}>{running ? <><Pause size={18} /> Pause</> : <><Play size={18} /> {t.status === "PAUSED" ? "Resume" : "Start"}</>}</button>
          <button className="btn-ghost" disabled={busy} onClick={() => act({ action: "skip" })}><SkipForward size={16} /> Skip</button>
        </div>
        <div className="mt-6 flex items-center gap-2" aria-label={`${t.round % t.longEvery} of ${t.longEvery} focus sessions before the long break`} role="img">
          {Array.from({ length: t.longEvery }, (_, i) => <span key={i} className={cn("h-2.5 w-2.5 rounded-full transition", i < (t.mode === "LONG" ? t.longEvery : t.round % t.longEvery) ? "bg-electric-500 shadow-[0_0_8px_#b83a55]" : "bg-slate-300 dark:bg-white/15")} />)}
        </div>
        {error && <p className="mt-4 text-sm text-rose-500" role="alert">{error}</p>}
      </div>

      <div className="space-y-6">
        <section className="card card-pad">
          <h2 className="h2 mb-4">Today</h2>
          <div className="grid grid-cols-2 gap-4">
            <div><div className="font-display text-3xl font-bold"><CountUp value={Math.floor(view.today.seconds / 60)} /></div><div className="muted text-xs">minutes focused</div></div>
            <div><div className="font-display text-3xl font-bold"><CountUp value={view.today.sessions} /></div><div className="muted text-xs">sessions finished</div></div>
          </div>
          <ProgressBar className="mt-4" value={Math.min(100, Math.round((view.today.seconds / 60 / goalMin) * 100))} label={`Goal: ${hours(goalMin * 60)}`} color="bg-electric-500" />
          <p className="muted mt-3 text-sm">All time: {hours(view.total.seconds)} in {view.total.sessions} finished {view.total.sessions === 1 ? "session" : "sessions"}.</p>
        </section>
        <Settings key={`${t.focusMin}-${t.shortMin}-${t.longMin}-${t.longEvery}`} t={t} busy={busy} save={saveSettings} />
        <section className="card card-pad">
          <h2 className="h2 mb-3">Session history</h2>
          {view.history.length === 0 ? <p className="muted text-sm">Finished sessions are listed here.</p> : (
            <ul className="space-y-2 text-sm">{view.history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2"><span className={cn("h-2 w-2 rounded-full", h.mode === "FOCUS" ? "bg-electric-500" : "bg-emerald-500")} />{MODE_LABEL[h.mode]}{!h.completed && <span className="muted text-xs">stopped early</span>}</span>
                <span className="muted text-xs">{Math.round(h.spentSec / 60)} min · {new Date(h.endedAt).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" })}</span>
              </li>
            ))}</ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Settings({ t, busy, save }: { t: FocusView["timer"]; busy: boolean; save: (p: Partial<FocusView["timer"]>) => void }) {
  const [f, setF] = useState({ focusMin: t.focusMin, shortMin: t.shortMin, longMin: t.longMin, longEvery: t.longEvery });
  const FIELDS = [["focusMin", "Focus", 5, 120], ["shortMin", "Short break", 1, 60], ["longMin", "Long break", 1, 60], ["longEvery", "Long break after", 2, 8]] as const;
  const ok = FIELDS.every(([k, , min, max]) => Number.isInteger(f[k]) && f[k] >= min && f[k] <= max);
  return (
    <section className="card card-pad">
      <h2 className="h2 mb-3">Durations</h2>
      <form className="grid grid-cols-2 gap-3" onSubmit={(e) => { e.preventDefault(); if (ok) save(f); }}>
        {FIELDS.map(([k, label, min, max]) => <label key={k} className="text-xs font-semibold">{label}<span className="muted font-normal"> ({k === "longEvery" ? "sessions" : "min"})</span><input type="number" className="input mt-1" min={min} max={max} value={Number.isNaN(f[k]) ? "" : f[k]} onChange={(e) => setF({ ...f, [k]: e.target.valueAsNumber })} /></label>)}
        <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-electric-500" checked={t.autoStart} onChange={(e) => save({ autoStart: e.target.checked })} /> Start the next session automatically</label>
        <button className="btn-ghost col-span-2" disabled={busy || !ok}>Save durations</button>
        {!ok && <p className="col-span-2 text-xs text-rose-500">Focus 5 to 120 min, breaks 1 to 60 min, long break after 2 to 8 sessions.</p>}
      </form>
      {t.status !== "IDLE" && <p className="muted mt-2 text-xs">New lengths apply from the next session.</p>}
    </section>
  );
}
