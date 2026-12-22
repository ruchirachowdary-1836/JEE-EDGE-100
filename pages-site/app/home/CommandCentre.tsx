"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Flame, Hourglass, ListChecks, RotateCw, NotebookPen, Crosshair, CalendarClock, ArrowRight } from "lucide-react";
import { load, currentlyWrong } from "@site/lib/progress";
import { useStudent, streak, activeDays, focusMinutesOn, today, daysTo, EXAMS } from "@site/lib/student";
import { NAV_GROUPS } from "../SiteShell";

type QMeta = [id: string, chapter: string];

function greeting() { const h = new Date().getHours(); return h < 5 ? "Burning the midnight oil" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening"; }

export function CommandCentre({ qmeta }: { qmeta: QMeta[] }) {
  const s = useStudent();
  const [stats, setStats] = useState<{ streak: number; wrong: number; lastMock: { score: number; max: number; title: string } | null; weak: [string, number][]; attempted: number } | null>(null);
  useEffect(() => {
    const p = load();
    const chap = new Map(qmeta);
    const per: Record<string, { ok: number; n: number }> = {};
    for (const [id, arr] of Object.entries(p.attempts)) { const c = chap.get(id); if (!c) continue; const x = (per[c] ??= { ok: 0, n: 0 }); for (const a of arr) { x.n++; if (a.ok) x.ok++; } }
    const weak = Object.entries(per).filter(([, v]) => v.n >= 3).map(([c, v]) => [c, Math.round((v.ok / v.n) * 100)] as [string, number]).sort((a, b) => a[1] - b[1]).slice(0, 3);
    const full = p.tests.filter((t) => t.max >= 240);
    const lm = full[full.length - 1];
    setStats({ streak: streak(activeDays()), wrong: currentlyWrong().length, lastMock: lm ? { score: lm.score, max: lm.max, title: lm.title } : null, weak, attempted: Object.keys(p.attempts).length });
  }, [qmeta]);
  if (!s || !stats) return null;

  const d = today();
  const goals = s.goals[d] ?? [];
  const daily = s.daily[d]?.ok.length ?? 0;
  const dueRev = Object.values(s.revisions).filter((r) => r.due <= Date.now()).length;
  const focusToday = focusMinutesOn(d);
  const cards = [
    { href: "/daily", icon: Flame, color: "text-orange-500", title: "Daily Challenge", value: daily >= 3 ? "Done ✓" : `${daily}/3`, hint: daily >= 3 ? "Back tomorrow" : "Takes ~6 minutes" },
    { href: "/goals", icon: ListChecks, color: "text-emerald-500", title: "Today's goals", value: `${goals.filter((g) => g.done).length}/${goals.length}`, hint: goals.length ? "Keep ticking" : "Plan your day" },
    { href: "/focus", icon: Hourglass, color: "text-electric-500", title: "Focused today", value: `${(focusToday / 60).toFixed(1)} h`, hint: "Start a session" },
    { href: "/revise", icon: RotateCw, color: "text-violet-500", title: "Revisions due", value: String(dueRev), hint: dueRev ? "Clear them first" : "All clear" },
    { href: "/mistakes", icon: NotebookPen, color: "text-rose-500", title: "Mistakes to fix", value: String(stats.wrong), hint: stats.wrong ? "Re-attempt & tag" : "Nothing pending" },
    { href: "/target", icon: Crosshair, color: "text-pink-500", title: "Last full mock", value: stats.lastMock ? `${Math.round((stats.lastMock.score / stats.lastMock.max) * 300)}/300` : "—", hint: `Target ${s.target.score}` },
  ];

  return (
    <div className="space-y-6">
      <section className="card bg-hero card-pad">
        <div className="flex flex-wrap items-start gap-6">
          <div className="min-w-0 flex-1">
            <div className="muted text-sm">{greeting()},</div>
            <h1 className="font-display text-3xl font-bold sm:text-4xl">{s.name} <span className="bg-gradient-to-r from-electric-400 to-violet-400 bg-clip-text text-transparent">→ AIR 100</span></h1>
            <p className="muted mt-2 max-w-xl text-sm">{stats.attempted === 0 ? "Start with today's Daily Challenge, then pick a chapter from the Priority Matrix." : stats.weak.length ? `Weakest right now: ${stats.weak.map(([c, a]) => `${c} (${a}%)`).join(", ")}. Fix those before adding new chapters.` : "Keep the rhythm: challenge, goals, focused practice, revision, analysis."}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={daily >= 3 ? "/pyq" : "/daily"} className="btn-primary">{daily >= 3 ? "Take a full mock" : "Today's challenge"} <ArrowRight size={16} /></Link>
              <Link href="/priority" className="btn-ghost">What should I study?</Link>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"><Flame className="text-orange-500" size={28} /><div><div className="font-display text-3xl font-bold leading-none">{stats.streak}</div><div className="muted text-xs">day streak</div></div></div>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {EXAMS.map((e) => (
            <div key={e.key} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
              <div className="muted flex items-center gap-1 text-xs"><CalendarClock size={13} /> {e.label}</div>
              <div className="font-display text-2xl font-bold">{daysTo(e.date)} <span className="muted text-sm font-normal">days</span></div>
              <div className="muted text-xs">{new Date(e.date).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}{e.key !== "adv" ? " (first day)" : ""}</div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <Link key={c.href} href={c.href} className="card card-pad flex items-center gap-4 transition hover:-translate-y-0.5 hover:border-electric-400">
            <c.icon className={c.color} size={26} />
            <div className="min-w-0 flex-1"><div className="muted text-xs">{c.title}</div><div className="font-display text-2xl font-bold">{c.value}</div></div>
            <div className="muted text-right text-xs">{c.hint}</div>
          </Link>
        ))}
      </div>

      {NAV_GROUPS.filter((g) => g.title !== "Start").map((g) => (
        <section key={g.title}>
          <div className="muted mb-2 text-xs font-bold uppercase tracking-wide">{g.title}</div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {g.items.map((n) => (
              <Link key={n.href} href={n.href} className="card flex items-center gap-3 p-4 text-sm font-semibold transition hover:border-electric-400"><n.icon size={18} className="text-electric-500" /> {n.label}</Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
