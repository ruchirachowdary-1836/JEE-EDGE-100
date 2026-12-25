import {
  Target, BookOpen, Clapperboard, Sigma, Dumbbell, FlaskConical, FileClock, Flame, Zap, Crosshair, Grid3x3, NotebookPen,
  RotateCw, Hourglass, ListChecks, Home, Github, CheckCircle2, Megaphone, Award, ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "@/components/AppShell";
import { CHAPTERS, FORMULAS, QUESTIONS, TOPICS, ANIMATIONS } from "@site/lib/data";
import { ALL_PAPERS, MOCK_PAPERS, PAPERS_2027 } from "@site/lib/mocks";
import { LandingCTA } from "./LandingCTA";

const ACCOUNTS = !!process.env.NEXT_PUBLIC_RESULTS_API;

const AIR100 = [
  { icon: Home, title: "Command Centre", text: "Your personal dashboard: exam countdowns, streak, today's goals, due revisions and weak chapters on one screen." },
  { icon: Flame, title: "Daily Challenge", text: "Three fresh questions every day — one per subject — with a streak counter to keep you consistent." },
  { icon: Zap, title: "Speed Drill", text: "Rapid-fire rounds with a per-question countdown to push your solving speed towards the AIR 100 pace." },
  { icon: Crosshair, title: "AIR 100 Target Tracker", text: "Set a target score and subject split; every mock is plotted against it so you see the exact gap to close." },
  { icon: Grid3x3, title: "Priority Matrix", text: "Chapter weightage × your accuracy → a ranked list of high-yield chapters you should fix first." },
  { icon: NotebookPen, title: "Mistake Notebook", text: "Every wrong answer collected automatically. Tag the cause, write the lesson, re-attempt until it's fixed." },
  { icon: RotateCw, title: "Revision Scheduler", text: "Spaced chapter revision on a 1 · 3 · 7 · 15 · 30-day ladder, so nothing fades before exam day." },
  { icon: Hourglass, title: "Focus Timer", text: "Pomodoro deep-work sessions per subject with a 12-week study heatmap and daily hours." },
  { icon: ListChecks, title: "Daily Goals", text: "Plan the day in small, checkable goals and review your completion rate across the week." },
  { icon: FileClock, title: "Mock Analyzer", text: "After every mock: time per question, time sinks, attempt rate, accuracy by subject and what to change next time." },
];

export default function Landing() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-4 sm:px-6">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-electric-500 to-violet-500 text-white"><Target size={18} /></span>
        <span className="font-display text-lg font-bold">JEE EDGE <span className="bg-gradient-to-r from-electric-400 to-violet-400 bg-clip-text text-transparent">100</span></span>
        <div className="ml-auto flex items-center gap-2">
          <a href="https://github.com/ruchirachowdary-1836/JEE-EDGE-100" className="btn-ghost !px-2.5" aria-label="Source code"><Github size={17} /></a>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <section className="card bg-hero card-pad mt-2 sm:!p-12">
          <div className="chip mb-5 bg-electric-500/10 text-electric-600 dark:text-electric-300">JEE Main 2027 · JEE Advanced 2027 · {ACCOUNTS ? "Free" : "Free · No sign-up"}</div>
          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
            Train for <span className="bg-gradient-to-r from-electric-400 to-violet-400 bg-clip-text text-transparent">AIR 100.</span>
          </h1>
          <p className="muted mt-4 max-w-2xl text-lg">Notes for every topic, {QUESTIONS.length} graded questions, {ALL_PAPERS.length} full mock papers, a PDF marksheet for every exam, the latest exam news and an AIR 100 toolkit that turns daily work into rank.</p>
          <div className="mt-8">{!ACCOUNTS && <div className="mb-2 text-sm font-semibold">What should we call you?</div>}<LandingCTA /></div>
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              [`${CHAPTERS.length}`, "chapters"],
              [`${TOPICS.length}`, "topics with notes"],
              [`${FORMULAS.length}+`, "formula deep-dives"],
              [`${ALL_PAPERS.length}`, "full mock papers"],
            ].map(([n, l]) => (
              <div key={l}><div className="font-display text-3xl font-bold">{n}</div><div className="muted text-sm">{l}</div></div>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">New for the 2027 batch</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <div className="card card-pad"><FileClock className="mb-3 text-violet-500" size={22} /><div className="font-display font-semibold">{PAPERS_2027.length} JEE Main 2027 mocks</div><p className="muted mt-1 text-sm">{PAPERS_2027.length * 75} new medium-to-hard questions in the 2027 pattern, with worked solutions. Original practice questions, not official ones.</p></div>
            <div className="card card-pad"><Award className="mb-3 text-violet-500" size={22} /><div className="font-display font-semibold">PDF marksheet</div><p className="muted mt-1 text-sm">After every exam: marks by subject, chapters to fix, where your time went and a seven-day plan.</p></div>
            <Link href="/news" className="card card-pad block transition hover:border-electric-400"><Megaphone className="mb-3 text-violet-500" size={22} /><div className="font-display font-semibold">JEE 2027 news</div><p className="muted mt-1 text-sm">Exam dates, notices and official links in one place.</p><span className="link mt-2 inline-flex items-center gap-1 text-sm">Read the news <ArrowRight size={14} /></span></Link>
          </div>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">Year-wise mock papers, 2022–2026</h2>
          <p className="muted mt-2 max-w-3xl">One full paper for each of the last five JEE Main years, built to that year&apos;s exact pattern — 90 questions with “attempt any 5 of 10” numericals for 2022–2024, and 75 compulsory questions from 2025 on. 3-hour timer, NTA-style palette, +4 / −1 marking and full solutions.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-5">
            {MOCK_PAPERS.map((p) => (
              <div key={p.year} className="card card-pad">
                <div className="font-display text-2xl font-bold">{p.year}</div>
                <div className="muted text-xs">{p.total} questions · {p.maxMarks} marks</div>
                <div className="muted text-xs">{p.patternShort}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">The AIR 100 toolkit</h2>
          <p className="muted mt-2 max-w-3xl">Ten tools built around what top rankers actually do: consistent daily practice, ruthless mistake analysis, speed, spaced revision and mock-by-mock improvement.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {AIR100.map((f) => (
              <div key={f.title} className="card card-pad">
                <f.icon className="mb-3 text-electric-500" size={22} />
                <div className="font-display font-semibold">{f.title}</div>
                <p className="muted mt-1 text-sm">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">Plus everything you need to learn</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              { icon: BookOpen, t: "Master notes", d: `${TOPICS.length} topics, 17 sections each` },
              { icon: Clapperboard, t: "Concept Studio", d: `${ANIMATIONS.length} interactive simulations` },
              { icon: Sigma, t: "Formula Lab", d: "Derivations, conditions, traps" },
              { icon: Dumbbell, t: "Question Gym", d: "5 unlockable levels per topic" },
              { icon: FlaskConical, t: "Chemistry Lab", d: "Periodic table, VSEPR, reaction map" },
            ].map((x) => (
              <div key={x.t} className="card card-pad"><x.icon className="mb-2 text-violet-500" size={20} /><div className="font-semibold">{x.t}</div><div className="muted text-sm">{x.d}</div></div>
            ))}
          </div>
        </section>

        <section className="card card-pad mt-14 text-center">
          <h2 className="font-display text-2xl font-bold">{ACCOUNTS ? "Ready to start?" : "Ready? It takes five seconds."}</h2>
          <ul className="muted mx-auto mt-3 flex max-w-xl flex-wrap justify-center gap-x-5 gap-y-1 text-sm">
            {[...(ACCOUNTS ? ["Free account", "No password to remember"] : ["No sign-in", "No email needed"]), "Export your progress anytime"].map((x) => <li key={x} className="flex items-center gap-1"><CheckCircle2 size={14} className="text-emerald-500" /> {x}</li>)}
          </ul>
          <div className="mx-auto mt-5 flex max-w-lg justify-center"><LandingCTA /></div>
        </section>
      </main>
    </div>
  );
}
