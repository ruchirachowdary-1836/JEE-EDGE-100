"use client";
/**
 * Name-only student profile and the AIR 100 toolkit data for the static edition.
 * No sign-in: the student types a name once and everything is kept in this browser's localStorage.
 */
import { useEffect, useState } from "react";
import { load as loadProgress } from "@site/lib/progress";

export type FocusRec = { t: number; min: number; subject: string; label: string };
export type GoalRec = { id: string; text: string; done: boolean };
export type RevRec = { stage: number; last: number; due: number };
export type Details = { className: string; school: string; city: string; state: string; email: string; phone: string };
export type Student = {
  v: 1;
  name: string;
  /** printed on marksheets; sent to JEE EDGE 100 only when `share` is on */
  details: Details;
  share: boolean;
  joinedAt: number;
  target: { score: number; physics: number; chemistry: number; mathematics: number };
  focus: FocusRec[];
  goals: Record<string, GoalRec[]>; // by IST day
  daily: Record<string, { ids: string[]; ok: boolean[] }>; // by IST day
  revisions: Record<string, RevRec>; // by chapter slug
  mistakeTags: Record<string, { tag: string; note: string; fixed?: boolean }>;
  speed: { t: number; n: number; correct: number; avgSec: number }[];
};

const KEY = "jee-edge-student-v1";
const empty = (): Student => ({
  v: 1, name: "", details: { className: "", school: "", city: "", state: "", email: "", phone: "" }, share: false, joinedAt: 0,
  target: { score: 280, physics: 95, chemistry: 95, mathematics: 90 },
  focus: [], goals: {}, daily: {}, revisions: {}, mistakeTags: {}, speed: [],
});

let cache: Student | null = null;
const listeners = new Set<() => void>();

export function loadStudent(): Student {
  if (cache) return cache;
  let s = empty();
  try { const raw = localStorage.getItem(KEY); if (raw) s = { ...empty(), ...JSON.parse(raw) }; } catch { /* fresh */ }
  cache = s;
  return s;
}
export function saveStudent(patch: Partial<Student> | ((s: Student) => Partial<Student>)) {
  const cur = loadStudent();
  const next = { ...cur, ...(typeof patch === "function" ? patch(cur) : patch) };
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* memory only */ }
  listeners.forEach((l) => l());
}
export function setName(name: string) {
  const s = loadStudent();
  saveStudent({ name: name.trim().slice(0, 40), joinedAt: s.joinedAt || Date.now() });
}
/** A different person is taking over this browser: their details and sharing choice must not carry over. */
export function clearName() { const e = empty(); saveStudent({ name: "", details: e.details, share: false }); try { localStorage.removeItem("jee-edge-browser-key"); } catch { /* ignore */ } }

/** React hook: re-renders on any change to the student store. Returns null until mounted (avoids hydration mismatch). */
export function useStudent(): Student | null {
  const [s, setS] = useState<Student | null>(null);
  useEffect(() => {
    setS(loadStudent());
    const fn = () => setS({ ...loadStudent() });
    listeners.add(fn);
    const onStorage = (e: StorageEvent) => { if (e.key === KEY) { cache = null; fn(); } };
    window.addEventListener("storage", onStorage);
    return () => { listeners.delete(fn); window.removeEventListener("storage", onStorage); };
  }, []);
  return s;
}

// ---------- Dates (IST, matching the rest of the app) ----------
export const dayOf = (t: number) => new Date(t + 5.5 * 3600_000).toISOString().slice(0, 10);
export const today = () => dayOf(Date.now());
export const DAY = 86400_000;

/** Days with any study activity: practice attempts, focus sessions, tests, daily challenge or reviewed cards. */
export function activeDays(): Set<string> {
  const p = loadProgress();
  const s = loadStudent();
  const days = new Set<string>();
  for (const arr of Object.values(p.attempts)) for (const a of arr) if (a.t) days.add(dayOf(a.t));
  for (const h of p.history) days.add(dayOf(h.t));
  for (const t of p.tests) days.add(dayOf(t.t));
  for (const f of s.focus) days.add(dayOf(f.t));
  for (const d of Object.keys(s.daily)) if (s.daily[d].ok.length) days.add(d);
  return days;
}
export function streak(days = activeDays()) {
  let n = 0;
  let t = Date.now();
  if (!days.has(dayOf(t))) t -= DAY; // today not done yet: streak still alive from yesterday
  while (days.has(dayOf(t))) { n++; t -= DAY; }
  return n;
}
export function focusMinutesOn(day: string) {
  return loadStudent().focus.filter((f) => dayOf(f.t) === day).reduce((a, f) => a + f.min, 0);
}

// ---------- Deterministic pseudo-random (same daily challenge for everyone on a day) ----------
export function seeded(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

// ---------- Exam dates ----------
export const EXAMS = [
  { key: "main1", label: "JEE Main 2027 · Session 1", date: "2027-01-20T09:00:00+05:30" },
  { key: "main2", label: "JEE Main 2027 · Session 2", date: "2027-04-02T09:00:00+05:30" },
  { key: "adv", label: "JEE Advanced 2027", date: "2027-05-23T09:00:00+05:30" },
];
export function daysTo(iso: string) { return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / DAY)); }

// ---------- Chapter revision ladder (1 · 3 · 7 · 15 · 30 days) ----------
export const REV_LADDER = [1, 3, 7, 15, 30];
export function markRevised(chapter: string) {
  saveStudent((s) => {
    const cur = s.revisions[chapter];
    const stage = cur ? Math.min(cur.stage + 1, REV_LADDER.length) : 0;
    const gap = REV_LADDER[Math.min(stage, REV_LADDER.length - 1)];
    return { revisions: { ...s.revisions, [chapter]: { stage, last: Date.now(), due: Date.now() + gap * DAY } } };
  });
}
