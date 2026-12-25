"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Target, Menu, X, BookOpen, Clapperboard, Sigma, FlaskConical, Dumbbell, Repeat, Trophy, Timer, LineChart, Home,
  FileClock, CalendarCheck, Flame, Hourglass, NotebookPen, Crosshair, Zap, Grid3x3, RotateCw, ListChecks, LogOut, Megaphone, FileBadge,
} from "lucide-react";
import { ThemeToggle } from "@/components/AppShell";
import { cn } from "@/lib/utils";
import { useStudent, clearName } from "@site/lib/student";
import { flushResults, RESULTS_API, signOut } from "@site/lib/share";
import { NameForm } from "./NameForm";
import { AccountGate } from "./AccountGate";

export const NAV_GROUPS = [
  { title: "Start", items: [
    { href: "/home", label: "Command Centre", icon: Home },
    { href: "/news", label: "JEE 2027 News", icon: Megaphone },
    { href: "/strategy", label: "Exam Playbook", icon: Trophy },
  ] },
  { title: "Learn", items: [
    { href: "/syllabus", label: "Syllabus & Notes", icon: BookOpen },
    { href: "/studio", label: "Concept Studio", icon: Clapperboard },
    { href: "/formulas", label: "Formula Lab", icon: Sigma },
    { href: "/chemistry", label: "Chemistry Lab", icon: FlaskConical },
  ] },
  { title: "Practise & test", items: [
    { href: "/pyq", label: "Full Mocks 2022–27", icon: FileClock },
    { href: "/gym", label: "Question Gym", icon: Dumbbell },
    { href: "/test", label: "Custom timed test", icon: Timer },
    { href: "/daily", label: "Daily Challenge", icon: Flame },
    { href: "/speed", label: "Speed Drill", icon: Zap },
  ] },
  { title: "AIR 100 toolkit", items: [
    { href: "/target", label: "Target Tracker", icon: Crosshair },
    { href: "/priority", label: "Priority Matrix", icon: Grid3x3 },
    { href: "/mistakes", label: "Mistake Notebook", icon: NotebookPen },
    { href: "/revise", label: "Revision Scheduler", icon: RotateCw },
    { href: "/focus", label: "Focus Timer", icon: Hourglass },
    { href: "/goals", label: "Daily Goals", icon: ListChecks },
    { href: "/revision", label: "Flashcards", icon: Repeat },
    { href: "/results", label: "My Marksheets", icon: FileBadge },
    { href: "/progress", label: "Progress", icon: LineChart },
  ] },
];
const TOP = ["/home", "/news", "/syllabus", "/pyq", "/gym", "/results"];
const ALL = NAV_GROUPS.flatMap((g) => g.items);

export function SiteShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const student = useStudent();
  useEffect(() => { void flushResults(); }, []); // retry results that could not be sent last time
  const entered = !!student?.name && (!RESULTS_API || !!student.token);
  const isActive = (href: string) => path === href || path.startsWith(href + "/");

  // The landing page has its own layout.
  if (path === "/") return <>{children}</>;

  const header = (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3">
        <Link href={entered ? "/home" : "/"} className="flex shrink-0 items-center gap-2 whitespace-nowrap">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-electric-500 to-violet-500 text-white"><Target size={18} /></span>
          <span className="font-display text-lg font-bold">JEE EDGE <span className="bg-gradient-to-r from-electric-400 to-violet-400 bg-clip-text text-transparent">100</span></span>
        </Link>
        <nav className="ml-4 hidden min-w-0 flex-1 items-center gap-1 2xl:flex">
          {ALL.filter((n) => TOP.includes(n.href)).map((n) => (
            <Link key={n.href} href={n.href} className={cn("flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition", isActive(n.href) ? "bg-electric-500/10 text-electric-600 dark:text-electric-300" : "muted hover:bg-[var(--surface-2)] hover:text-[var(--text)]")}>
              <n.icon size={15} /> {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-2 whitespace-nowrap">
          {entered && <span className="hidden text-sm font-semibold sm:inline">Hi, {student.name.split(" ")[0]}</span>}
          <ThemeToggle />
          <button className="btn-ghost !px-2.5" onClick={() => setOpen(!open)} aria-label="All sections" aria-expanded={open}>{open ? <X size={18} /> : <Menu size={18} />}<span className="hidden text-sm md:inline">All sections</span></button>
        </div>
      </div>
      {open && (
        <div className="max-h-[75vh] overflow-y-auto border-t border-[var(--border)] px-4 py-4">
          <div className="mx-auto grid max-w-7xl gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {NAV_GROUPS.map((g) => (
              <div key={g.title}>
                <div className="muted mb-1 text-xs font-bold uppercase tracking-wide">{g.title}</div>
                <div className="grid gap-0.5">
                  {g.items.map((n) => (
                    <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className={cn("flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition", isActive(n.href) ? "bg-electric-500/10 text-electric-600 dark:text-electric-300" : "muted hover:bg-[var(--surface-2)] hover:text-[var(--text)]")}>
                      <n.icon size={15} /> {n.label}
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {entered && (
            <div className="mx-auto mt-4 flex max-w-7xl justify-end">
              <button className="btn-ghost text-xs" onClick={() => { if (RESULTS_API) signOut(); else clearName(); setOpen(false); }}><LogOut size={14} /> {RESULTS_API ? "Sign out" : `Not ${student.name.split(" ")[0]}? Change name`}</button>
            </div>
          )}
        </div>
      )}
    </header>
  );

  return (
    <div className="min-h-screen">
      {header}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
        {path.startsWith("/news") ? children : student === null ? null : entered ? children : RESULTS_API ? <div className="mt-6 flex justify-center"><AccountGate /></div> : (
          <div className="mx-auto mt-10 max-w-md">
            <div className="card card-pad">
              <div className="h2 mb-1">Welcome to JEE EDGE 100</div>
              <p className="muted mb-4 text-sm">No sign-in needed. Enter your name to continue — your progress is saved in this browser.</p>
              <NameForm />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
