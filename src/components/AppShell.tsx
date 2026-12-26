"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  LayoutDashboard, House, ChevronDown, type LucideIcon, CalendarRange, BarChart3, BookOpen, Clapperboard, Sigma, FlaskConical, Dumbbell,
  Archive, Users, ClipboardList, Timer, NotebookPen, Repeat, Settings, ShieldCheck, LogOut, Menu, X, Sun, Moon, Target, Trophy, Hourglass, Layers, FolderOpen, FileQuestion, SlidersHorizontal, UserCog, Mail, Library, GraduationCap, Atom, Shapes, Sparkles, Search, Swords, Medal, Route, WandSparkles, MessagesSquare, Flag, Megaphone, ScrollText, Camera, HeartPulse, ListChecks, Download, CalendarDays,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Wallpaper } from "@/components/Wallpaper";
import { Fold } from "@/components/motion";
import { NoteBell } from "@/components/NoteBell";
import { clearPacks } from "@/lib/offline";

type Item = { href: string; label: string; icon: LucideIcon; about?: string };
type Section = { group: string; icon: LucideIcon; items: Item[]; also?: string[] };

/** The student menu: Home plus five sections. "also" lists pages that belong to a section but are not in the menu. */
const HOME: Item = { href: "/dashboard", label: "Home", icon: House };
const NEWS: Item = { href: "/announcements", label: "Announcements", icon: Megaphone };
const NAV: Section[] = [
  { group: "Learn", icon: BookOpen, also: ["/chapter", "/topic", "/labs/chemistry"], items: [
    { href: "/syllabus", label: "Master Notes", icon: BookOpen, about: "The whole syllabus, chapter by chapter" },
    { href: "/studio", label: "Concept Studio", icon: Clapperboard, about: "Interactive lessons" },
    { href: "/formulas", label: "Formula Lab", icon: Sigma, about: "Formulas by chapter" },
    { href: "/labs/physics", label: "Physics Lab", icon: Atom, about: "Experiments you can change" },
    { href: "/chemistry", label: "Chemistry Lab", icon: FlaskConical, about: "Periodic table, reactions, experiments" },
    { href: "/labs/mathematics", label: "Mathematics Lab", icon: Shapes, about: "Draw graphs, explore geometry" },
    { href: "/doubts", label: "Doubt Solver", icon: Sparkles, about: "Ask about a question" },
    { href: "/materials", label: "Study Materials", icon: FolderOpen, about: "Files to read or download" },
    { href: "/downloads", label: "Offline Study", icon: Download, about: "Save chapters on this device" },
  ]},
  { group: "Practise", icon: Dumbbell, also: ["/q"], items: [
    { href: "/practice", label: "Adaptive Practice", icon: Sparkles, about: "Sets built from your scores" },
    { href: "/gym", label: "Question Gym", icon: Dumbbell, about: "Questions by topic, in five levels" },
    { href: "/bank", label: "Question Search", icon: Search, about: "Find a question or a note" },
    { href: "/pyq", label: "PYQ Library", icon: Archive, about: "Past papers and question trends" },
    { href: "/quiz", label: "Quiz Generator", icon: ListChecks, about: "A quick quiz on what you choose" },
    { href: "/advanced", label: "Advanced Arena", icon: Trophy, about: "JEE Advanced formats and part marks" },
    { href: "/arena", label: "Formula Arena", icon: Swords, about: "Race the clock on formulas" },
  ]},
  { group: "Test", icon: Timer, items: [
    { href: "/exams", label: "Exam Simulator", icon: Timer, about: "Timed mock tests" },
    { href: "/rankings", label: "Rankings", icon: Medal, about: "How you did among students here" },
    { href: "/analytics", label: "Rank Analytics", icon: BarChart3, about: "Marks lost, speed, weak chapters" },
  ]},
  { group: "Improve", icon: Repeat, items: [
    { href: "/path", label: "Learning Path", icon: Route, about: "What to study next, and why" },
    { href: "/mistakes", label: "Mistake Notebook", icon: NotebookPen, about: "Questions to try again" },
    { href: "/revision", label: "Revision Centre", icon: Repeat, about: "What is due today" },
    { href: "/flashcards", label: "Flashcards", icon: Layers, about: "Decks by chapter" },
    { href: "/smart-notes", label: "Smart Notes", icon: WandSparkles, about: "Turn your notes into revision sheets" },
  ]},
  { group: "Focus", icon: CalendarRange, items: [
    { href: "/plan", label: "Study Planner", icon: CalendarRange, about: "Your daily tasks" },
    { href: "/focus", label: "Focus Room", icon: Hourglass, about: "Study in timed sessions" },
    { href: "/challenges", label: "Challenges", icon: Target, about: "Daily and weekly sets, badges" },
    { href: "/community", label: "Community", icon: MessagesSquare, about: "Ask, answer and study in groups" },
    { href: "/strategy", label: "Exam Playbook", icon: Trophy, about: "How to take the paper" },
  ]},
];
const within = (path: string, href: string) => path === href || path.startsWith(href + "/");
const sectionOf = (path: string) => NAV.find((s) => [...s.items.map((i) => i.href), ...(s.also ?? [])].some((h) => within(path, h)))?.group;

const ADMIN_NAV: { group: string; items: Item[] }[] = [
  { group: "Admin", items: [
    { href: "/admin", label: "Overview", icon: LayoutDashboard },
    { href: "/admin/students", label: "Students", icon: Users },
    { href: "/admin/results", label: "Exam marks", icon: ClipboardList },
    { href: "/admin/accounts", label: "Accounts & roles", icon: UserCog },
    { href: "/admin/proctoring", label: "Exam sessions", icon: Camera },
    { href: "/admin/messages", label: "Messages", icon: Mail },
    { href: "/admin/moderation", label: "Moderation", icon: Flag },
    { href: "/admin/announcements", label: "Announcements", icon: Megaphone },
    { href: "/admin/usage", label: "Platform use", icon: HeartPulse },
    { href: "/admin/audit", label: "Activity log", icon: ScrollText },
  ]},
  { group: "Content", items: [
    { href: "/admin/content", label: "Review queue", icon: Library },
    { href: "/admin/syllabus", label: "Subjects & chapters", icon: BookOpen },
    { href: "/admin/materials", label: "Study materials", icon: FolderOpen },
    { href: "/admin/flashcards", label: "Flashcards", icon: Layers },
    { href: "/admin/formulas", label: "Formulas", icon: Sigma },
    { href: "/admin/questions", label: "Questions & PYQs", icon: FileQuestion },
    { href: "/admin/reports", label: "Question reports", icon: Flag },
    { href: "/admin/questions/quality", label: "Quality checks", icon: ShieldCheck },
    { href: "/admin/animations", label: "Interactive lessons", icon: Clapperboard },
    { href: "/admin/timetable", label: "Test timetable", icon: CalendarDays },
    { href: "/admin/mocks", label: "Mock exams", icon: Timer },
    { href: "/admin/settings", label: "Exam configuration", icon: SlidersHorizontal },
  ]},
];

export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = useState(true);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  const toggle = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try { localStorage.setItem("jee-theme", next ? "dark" : "light"); } catch {}
  };
  return (
    <button onClick={toggle} className={cn("btn-ghost !px-2.5", className)} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}>
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-electric-500 to-violet-500 text-white shadow-lg shadow-electric-500/30">
        <Target size={18} />
      </span>
      {!compact && (
        <span className="font-display text-lg font-bold tracking-tight">
          JEE EDGE <span className="bg-gradient-to-r from-electric-400 to-violet-400 bg-clip-text text-transparent">100</span>
        </span>
      )}
    </Link>
  );
}

function NavLink({ item, active, onNavigate }: { item: Item; active: boolean; onNavigate?: () => void }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
      className={cn("group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-electric-400",
        active ? "text-electric-700 dark:text-electric-300" : "muted hover:bg-[var(--surface-2)] hover:text-[var(--text)]")}>
      {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-electric-500/15" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
      <Icon size={17} className="relative transition-transform duration-200 group-hover:scale-110" />
      <span className="relative">{item.label}</span>
    </Link>
  );
}

/** Admin pages stay fully listed; there are few of them and each is a separate job. */
function AdminLinks({ path, onNavigate }: { path: string; onNavigate?: () => void }) {
  return (
    <nav className="space-y-5" aria-label="Admin">
      {[...ADMIN_NAV, { group: "Preview", items: [{ href: "/dashboard", label: "Student view", icon: GraduationCap }] }].map((g) => (
        <div key={g.group}>
          <div className="muted mb-1.5 px-3 text-xs font-semibold">{g.group}</div>
          <div className="space-y-0.5">{g.items.map((it) => <NavLink key={it.href} item={it} active={it.href === "/admin" ? path === it.href : within(path, it.href)} onNavigate={onNavigate} />)}</div>
        </div>
      ))}
    </nav>
  );
}

/** Home and five sections; one section is open at a time, starting with the one you are in. */
function StudentLinks({ path, isAdmin, id, onNavigate }: { path: string; isAdmin: boolean; id: string; onNavigate?: () => void }) {
  const here = sectionOf(path);
  const [open, setOpen] = useState<string | undefined>(here ?? "Learn");
  useEffect(() => { if (here) setOpen(here); }, [here]);
  return (
    <nav className="space-y-1" aria-label="Main">
      {isAdmin && <NavLink item={{ href: "/admin", label: "Admin dashboard", icon: ShieldCheck }} active={false} onNavigate={onNavigate} />}
      <NavLink item={HOME} active={path === HOME.href} onNavigate={onNavigate} />
      <NavLink item={NEWS} active={path === NEWS.href} onNavigate={onNavigate} />
      {NAV.map((s) => {
        const on = open === s.group, Icon = s.icon;
        return (
          <div key={s.group}>
            <button type="button" aria-expanded={on} aria-controls={`${id}-${s.group}`} onClick={() => setOpen(on ? undefined : s.group)}
              className={cn("group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors hover:bg-[var(--surface-2)] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-electric-400", here !== s.group && !on && "muted")}>
              <Icon size={17} className={cn("transition-transform duration-200 group-hover:scale-110", here === s.group && "text-electric-500")} />
              <span className="flex-1 text-left">{s.group}</span>
              <ChevronDown size={15} className={cn("transition-transform duration-300", on && "rotate-180")} />
            </button>
            <Fold open={on} id={`${id}-${s.group}`}><div className="ml-5 space-y-0.5 border-l border-[var(--border)] py-1 pl-2">{s.items.map((it) => <NavLink key={it.href} item={it} active={within(path, it.href)} onNavigate={onNavigate} />)}</div></Fold>
          </div>
        );
      })}
    </nav>
  );
}

/** Phones: six buttons along the bottom. A section button opens a short list of its pages. */
function BottomBar({ path }: { path: string }) {
  const here = sectionOf(path);
  const [sheet, setSheet] = useState<string>();
  useEffect(() => setSheet(undefined), [path]);
  useEffect(() => {
    if (!sheet) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setSheet(undefined); };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [sheet]);
  const section = NAV.find((s) => s.group === sheet);
  const cell = "relative flex min-h-[60px] flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-transform active:scale-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-electric-400";
  const face = (on: boolean, Icon: LucideIcon, label: string) => (
    <>
      <span className="relative grid h-7 w-12 place-items-center">{on && <motion.span layoutId="tab-active" className="absolute inset-0 rounded-full bg-electric-500/20" transition={{ type: "spring", stiffness: 420, damping: 32 }} />}<Icon size={19} className="relative" /></span>
      {label}
    </>
  );
  const color = (on: boolean) => (on ? "text-electric-700 dark:text-electric-300" : "muted");
  const lit = sheet ?? here;
  return (
    <div className="no-print lg:hidden">
      <AnimatePresence>
        {section && (
          <>
            <motion.div key="shade" className="fixed inset-0 z-30 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSheet(undefined)} />
            <motion.div key="sheet" id="section-sheet" className="fixed inset-x-0 bottom-0 z-30 rounded-t-3xl border-t border-[var(--border)] bg-[var(--surface)] p-4 pb-[calc(76px+env(safe-area-inset-bottom))]"
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", damping: 32, stiffness: 340 }}>
              <div className="mb-2 flex items-center justify-between"><h2 className="h2">{section.group}</h2><button type="button" className="btn-ghost !px-2.5" onClick={() => setSheet(undefined)} aria-label="Close list"><X size={16} /></button></div>
              <ul key={section.group} className="stagger space-y-1">
                {section.items.map((it) => (
                  <li key={it.href}><Link href={it.href} onClick={() => setSheet(undefined)} aria-current={within(path, it.href) ? "page" : undefined} className={cn("flex items-center gap-3 rounded-2xl p-3 transition active:scale-[0.98]", within(path, it.href) ? "bg-electric-500/15" : "active:bg-[var(--surface-2)]")}>
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-electric-500/10 text-electric-500"><it.icon size={19} /></span>
                    <span><span className="block text-sm font-semibold">{it.label}</span><span className="muted block text-xs">{it.about}</span></span>
                  </Link></li>
                ))}
              </ul>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <nav aria-label="Sections" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[var(--border)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)]">
        <Link href={HOME.href} onClick={() => setSheet(undefined)} aria-current={path === HOME.href ? "page" : undefined} className={cn(cell, color(!sheet && path === HOME.href))}>{face(!sheet && path === HOME.href, House, "Home")}</Link>
        {NAV.map((s) => <button key={s.group} type="button" aria-expanded={sheet === s.group} aria-controls="section-sheet" onClick={() => setSheet(sheet === s.group ? undefined : s.group)} className={cn(cell, color(lit === s.group))}>{face(lit === s.group, s.icon, s.group)}</button>)}
      </nav>
    </div>
  );
}

export function AppShell({ user, children }: { user: { name: string; email: string; role: string }; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const isAdmin = user.role === "ADMIN";
  const path = usePathname();
  // admins get their own workspace, and a way across to the student side to check how things look there
  const inAdmin = isAdmin && within(path, "/admin");
  // keeps "stay signed in" true: each visit moves the session's expiry forward
  useEffect(() => { void fetch("/api/auth/refresh", { method: "POST" }).catch(() => {}); }, []);
  const [logoutFailed, setLogoutFailed] = useState(false);
  const logout = async () => {
    const ok = await fetch("/api/auth/logout", { method: "POST" }).then((r) => r.ok, () => false);
    setLogoutFailed(!ok);
    if (!ok) return;
    await clearPacks().catch(() => {}); // the next person on this device should not see them
    router.push(isAdmin ? "/admin/login" : "/login");
    router.refresh();
  };
  const links = (id: string, close?: () => void) => inAdmin ? <AdminLinks path={path} onNavigate={close} /> : <StudentLinks path={path} isAdmin={isAdmin} id={id} onNavigate={close} />;
  const footer = (
    <div className="border-t border-[var(--border)] pt-3">
      <Link href="/settings" onClick={() => setOpen(false)} aria-current={path === "/settings" ? "page" : undefined} className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[var(--surface-2)]">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-violet-500/15 font-bold text-violet-500">{user.name.slice(0, 1).toUpperCase()}</span>
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{user.name}</span><span className="muted block text-xs">Profile and settings</span></span>
        <Settings size={16} className="muted transition-transform duration-500 group-hover:rotate-90" />
      </Link>
      <div className="mt-2 flex gap-2"><button onClick={logout} className="btn-ghost flex-1"><LogOut size={16} /> Log out</button><NoteBell up /><ThemeToggle /></div>
      {logoutFailed && <p className="mt-2 text-xs text-rose-500" role="alert">Could not log out. Check your connection and try again.</p>}
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen">
      <Wallpaper variant="quiet" />
      <a href="#content" className="btn-primary fixed left-3 top-3 z-50 -translate-y-20 focus:translate-y-0">Skip to content</a>
      {/* desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--border)] bg-[var(--surface)] px-3 py-5 lg:flex">
        <div className="mb-6 px-2"><Logo /></div>
        <div className="flex-1 overflow-y-auto pr-1">{links("side")}</div>
        {footer}
      </aside>

      {/* mobile top bar */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface)]/90 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
        <div className="flex gap-2"><NoteBell /><button className="btn-ghost !px-2.5" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={18} /></button></div>
      </header>
      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col bg-[var(--surface)] px-3 py-5 lg:hidden"
              initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: "spring", damping: 28, stiffness: 300 }}>
              <div className="mb-6 flex items-center justify-between px-2">
                <Logo />
                <button className="btn-ghost !px-2.5" onClick={() => setOpen(false)} aria-label="Close menu"><X size={18} /></button>
              </div>
              <div className="flex-1 overflow-y-auto">{links("menu", () => setOpen(false))}</div>
              {footer}
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {!inAdmin && <BottomBar path={path} />}

      <main id="content" className={cn("lg:pl-64", !inAdmin && "pb-20 lg:pb-0")}>
        <div key={path} className="fade-up mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
    </MotionConfig>
  );
}
