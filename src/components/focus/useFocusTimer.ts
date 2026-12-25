"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import type { FocusView } from "@/lib/focus-server";

type Response = FocusView & { finished: "FOCUS" | "SHORT" | "LONG" | null };

/** Two short notes, made in the browser so there is no sound file to load. */
function chime(ctx: AudioContext | null) {
  if (!ctx) return;
  [660, 880].forEach((hz, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.22;
    o.frequency.value = hz; o.connect(g).connect(ctx.destination);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.start(t); o.stop(t + 0.75);
  });
}

/**
 * The server keeps the timer; this hook only draws it. Time left is always "end time minus now", so a
 * sleeping laptop or a throttled background tab cannot make it drift.
 */
export function useFocusTimer(initial: FocusView, onFinish?: (mode: "FOCUS" | "SHORT" | "LONG") => void) {
  const [view, setView] = useState(initial);
  const [left, setLeft] = useState(initial.timer.remainingMs);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const endAt = useRef(0), inFlight = useRef(false), retryAt = useRef(0), audio = useRef<AudioContext | null>(null), finish = useRef(onFinish);
  finish.current = onFinish;

  const apply = useCallback((r: FocusView) => { endAt.current = Date.now() + r.timer.remainingMs; setView(r); setLeft(r.timer.remainingMs); }, []);

  const call = useCallback(async (body?: Record<string, unknown>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (body && body.action !== "complete") setBusy(true);
    try {
      const r = await api<Response>("/api/focus", body ? { body } : {});
      setError("");
      apply(r);
      if (r.finished) { if (r.timer.sound) chime(audio.current); finish.current?.(r.finished); }
    } catch (e) {
      setError((e as Error).message);
      retryAt.current = Date.now() + 5000;
      // another tab moved on: take its state
      if (body) await api<Response>("/api/focus").then(apply).catch(() => {});
    } finally { inFlight.current = false; setBusy(false); }
  }, [apply]);

  useEffect(() => { endAt.current = Date.now() + initial.timer.remainingMs; }, [initial]);

  const running = view.timer.status === "RUNNING";
  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const ms = Math.max(0, endAt.current - Date.now());
      setLeft(ms);
      if (ms === 0 && Date.now() > retryAt.current) { retryAt.current = Date.now() + 1000; void call({ action: "complete" }); }
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [running, view, call]);

  // coming back to the tab picks up changes made elsewhere
  useEffect(() => {
    const sync = () => { if (document.visibilityState === "visible") void call(); };
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, [call]);

  const act = (body: Record<string, unknown>) => {
    // browsers allow sound only after a click, so the audio is prepared here
    if (body.action === "start" && !audio.current && typeof AudioContext !== "undefined") audio.current = new AudioContext();
    void audio.current?.resume().catch(() => {});
    return call(body);
  };
  return { view, left, running, busy, error, act };
}

export const MODE_LABEL = { FOCUS: "Focus", SHORT: "Short break", LONG: "Long break" } as const;
export function clock(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}
export { hours } from "./format";
