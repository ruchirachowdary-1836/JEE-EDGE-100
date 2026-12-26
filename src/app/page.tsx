import Link from "next/link";
import { unstable_cache } from "next/cache";
import { ArrowRight, BookOpen, Check, Compass, Dumbbell, FileText, Layers, LayoutDashboard, LogIn, NotebookPen, Sigma, Sparkles, Target, Timer, TrendingUp, Trophy } from "lucide-react";
import type { CSSProperties } from "react";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/config";
import { allowed, FEATURE_KEYS, FEATURE_LABEL } from "@/lib/features";
import { sampleTest } from "@/lib/sample-test";
import { SampleTest } from "@/components/landing/SampleTest";
import { LabDemo } from "@/components/landing/LabDemo";
import { noteCards } from "@/lib/note-cards";
import { SITE_ABOUT, siteBase } from "@/lib/site";
import { SUBJECT_META } from "@/lib/utils";
import { CountUp, Reveal } from "@/components/motion";
import { HeroArt } from "@/components/landing/HeroArt";
import { SiteFooter, SiteNav } from "@/components/landing/SiteNav";
import { Wallpaper } from "@/components/Wallpaper";

export const metadata = { title: { absolute: "JEE EDGE 100 · Your Rank. Your Strategy. Your Edge." }, description: "One intelligent platform to master concepts, practise smarter, analyse mistakes and prepare for JEE Main and Advanced." };

const FEATURES = [
  { icon: LayoutDashboard, title: "A daily action plan", text: "Built each day from your due reviews, mistakes, weak topics and tests. Tasks tick off as your work is saved." },
  { icon: Target, title: "Adaptive practice", text: "Sets that follow your topic scores: simpler questions where you struggle, harder ones where you are ready." },
  { icon: Layers, title: "Interactive Flashcards", text: "Decks for every chapter that flip in 3D and come back just before you would forget them." },
  { icon: Timer, title: "Exam simulator", text: "The real layout, marking and timer. Answers are saved as you go and survive a refresh or a lost connection." },
  { icon: Sparkles, title: "Doubt solver", text: "Type a doubt or send a photo. Ask for hints or a full answer, at the level you need." },
  { icon: TrendingUp, title: "Readiness you can check", text: "Separate scores for Main and Advanced, with every part and its weight shown." },
  { icon: Compass, title: "A plan that adjusts", text: "A 30, 60 or 90 day plan that moves missed tasks and aims practice at weak chapters." },
  { icon: BookOpen, title: "Notes and Study Materials", text: "Notes for every topic, from first principles to exam traps, with formula sheets." },
  { icon: Dumbbell, title: "Quiz and Practice Sessions", text: "Five levels per topic, full mock tests with JEE marking and a worked solution every time." },
];

const STEPS = [
  { icon: LogIn, title: "Log in", text: "Create a free account. You stay signed in on your device." },
  { icon: Target, title: "Set your study goals", text: "Choose your exam date, daily hours and question target." },
  { icon: NotebookPen, title: "Learn and practice", text: "Read a topic, solve its questions and flip its cards." },
  { icon: TrendingUp, title: "Track your progress", text: "See which chapters are strong and which need another pass." },
  { icon: Trophy, title: "Achieve your JEE goals", text: "Walk into the exam having practised the real format." },
];

/** Counted from the published library, at most an hour old. */
const library = unstable_cache(async () => {
  const [subjects, questions, formulas, concepts, reactions, notes, lessons] = await Promise.all([
    db.subject.findMany({ orderBy: { order: "asc" }, select: { slug: true, name: true, _count: { select: { questions: { where: { publishStatus: "PUBLISHED" } } } }, chapters: { where: { publishStatus: "PUBLISHED" }, select: { _count: { select: { topics: { where: { publishStatus: "PUBLISHED" } } } } } } } }),
    db.question.count({ where: { publishStatus: "PUBLISHED" } }),
    db.formula.count({ where: { publishStatus: "PUBLISHED" } }), db.conceptCard.count({ where: { publishStatus: "PUBLISHED" } }), db.namedReaction.count({ where: { publishStatus: "PUBLISHED" } }),
    db.note.findMany({ where: { publishStatus: "PUBLISHED" }, select: { sections: true, topic: { select: { slug: true } } } }),
    db.animation.count({ where: { publishStatus: "PUBLISHED" } }),
  ]);
  return {
    subjects: subjects.map((s) => ({ slug: s.slug, name: s.name, chapters: s.chapters.length, topics: s.chapters.reduce((a, c) => a + c._count.topics, 0), questions: s._count.questions })),
    questions, notes: notes.length, lessons, cards: formulas + concepts + reactions + notes.reduce((a, n) => a + noteCards(n.topic.slug, n.sections as { key: string; body: string }[]).length, 0),
  };
}, ["landing-library"], { revalidate: 3600 });

const PATHS = [
  { exam: "JEE Main", tint: "from-electric-500/20", href: "/practice?exam=MAIN", points: ["Single-correct and numerical questions with +4 and −1 marking", "Full 300-mark papers with a section for each subject", "Chapter tests at the pace the paper needs", "Its own readiness score"] },
  { exam: "JEE Advanced", tint: "from-violet-500/20", href: "/advanced", points: ["One or more correct, matching, paragraph and whole-number questions", "Part marks, worked out for each question type", "Challenges that mix several concepts", "Its own readiness score"] },
];

const ICON = { physics: Sparkles, chemistry: FileText, mathematics: Sigma } as Record<string, typeof Sigma>;

export default async function Home() {
  // a visitor can still read this page while the database is down
  const [user, lib, sample, rules] = await Promise.all([getCurrentUser(), library(), sampleTest(), getSettings()]).catch((e) => { console.error("Home page without the database:", e); return [null, null, null, null] as const; });
  const base = siteBase();
  const facts = { "@context": "https://schema.org", "@graph": [
    { "@type": "WebSite", "@id": `${base}/#site`, url: `${base}/`, name: "JEE EDGE 100", description: SITE_ABOUT, inLanguage: "en-IN", publisher: { "@id": `${base}/#org` } },
    { "@type": "EducationalOrganization", "@id": `${base}/#org`, name: "JEE EDGE", url: `${base}/`, logo: `${base}/icon.svg` },
  ] };
  const home = user ? (user.role === "ADMIN" ? "/admin" : "/dashboard") : null;
  const stats = lib && ([[lib.questions, "practice questions with solutions"], [lib.notes, "topics with full notes"], [lib.cards, "flashcards"], [lib.lessons, "interactive lessons"]] as const);
  const word = (t: string, i: number) => <span key={t} className="fade-up inline-block" style={{ "--i": i } as CSSProperties}>{t}&nbsp;</span>;
  return (
    <div id="home" className="overflow-x-clip">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(facts).replace(/</g, "\\u003c") }} />
      <Wallpaper variant="landing" />
      <SiteNav home={home} />
      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-16 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pb-24 lg:pt-24">
          <div>
            <p className="chip mb-5 bg-electric-500/10 !px-3 !py-1 text-electric-700 dark:text-electric-300">JEE Main and Advanced 2027</p>
            <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-6xl" aria-label="Your Rank. Your Strategy. Your Edge.">
              <span aria-hidden>{["Your", "Rank."].map(word)}<br />{["Your", "Strategy."].map((w, i) => word(w, i + 2))}<br /><span className="fade-up inline-block bg-gradient-to-r from-electric-500 to-violet-500 bg-clip-text pb-3 text-transparent dark:from-electric-300 dark:to-violet-400" style={{ "--i": 4 } as CSSProperties}>Your Edge.</span></span>
            </h1>
            <p className="muted fade-up mt-6 max-w-xl text-lg" style={{ "--i": 6 } as CSSProperties}>One intelligent platform to master concepts, practise smarter, analyse mistakes and prepare for JEE Main and Advanced.</p>
            <div className="fade-up mt-8 flex flex-wrap gap-3" style={{ "--i": 8 } as CSSProperties}>
              <Link href={home ?? "/register"} className="btn-primary !px-6 !py-3 text-base">{home ? "Open my dashboard" : "Start Free Preparation"} <ArrowRight size={18} /></Link>
              <a href="#features" className="btn-ghost !px-6 !py-3 text-base">Explore Features</a>
            </div>
          </div>
          <HeroArt />
        </section>

        {stats && <section aria-label="What is in the library" className="mx-auto max-w-7xl px-4 sm:px-6">
          <dl className="glass grid grid-cols-2 gap-6 p-6 text-center lg:grid-cols-4">
            {stats.map(([n, label]) => <div key={label} className="flex flex-col-reverse"><dt className="muted text-sm">{label}</dt><dd className="font-display text-3xl font-bold sm:text-4xl"><CountUp value={n} /></dd></div>)}
          </dl>
        </section>}

        <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-24 sm:px-6">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Everything between today and exam day</h2>
          <p className="muted mt-3 max-w-2xl">Each tool feeds the others: a wrong answer goes into your mistake notebook, and a finished focus session counts towards your streak.</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} i={i % 4} className={i === 0 ? "lg:col-span-2" : undefined}>
                <div className="glass card-lift h-full p-6">
                  <span className="mb-4 grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-electric-500/20 to-violet-500/20 text-electric-600 dark:text-electric-300"><f.icon size={22} /></span>
                  <h3 className="font-display font-semibold">{f.title}</h3><p className="muted mt-1.5 text-sm">{f.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section id="paths" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-24 sm:px-6">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Two exams, one account</h2>
          <p className="muted mt-3 max-w-2xl">Main and Advanced test you differently, so each has its own practice, tests and readiness score.</p>
          <div className="mt-10 grid gap-4 md:grid-cols-2">{PATHS.map((x, i) => <Reveal key={x.exam} i={i}><div className={`glass h-full bg-gradient-to-br ${x.tint} to-transparent p-6 sm:p-8`}><h3 className="font-display text-2xl font-bold">{x.exam}</h3><ul className="mt-4 space-y-2 text-sm">{x.points.map((t) => <li key={t} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-emerald-500" /> {t}</li>)}</ul><Link href={user ? x.href : `/login?next=${encodeURIComponent(x.href)}`} className="link mt-5 inline-flex items-center gap-1 text-sm">Practise for {x.exam} <ArrowRight size={14} /></Link></div></Reveal>)}</div>
        </section>

        {!!sample?.length && <section id="try" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-24 sm:px-6">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Try it now</h2>
          <p className="muted mb-10 mt-3 max-w-2xl">Three questions from the bank, with JEE Main marking and the full working. No account needed, and nothing is saved.</p>
          <SampleTest questions={sample} next={home ? "/practice" : "/register"} />
        </section>}

        <section id="demo" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-24 sm:px-6">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Change it and see</h2>
          <p className="muted mb-10 mt-3 max-w-2xl">This is one of the interactive lessons. Move the sliders and press play.</p>
          <div className="glass p-4 sm:p-6"><LabDemo /></div>
        </section>

        {lib && <section id="resources" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-24 sm:px-6">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Study Resources</h2>
          <p className="muted mt-3 max-w-2xl">The library follows the official JEE Main 2027 syllabus, and marks anything that goes beyond it.</p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {lib.subjects.map((s, i) => { const Icon = ICON[s.slug] ?? BookOpen; return (
              <Reveal key={s.slug} i={i}>
                <Link href={user ? `/syllabus/${s.slug}` : `/login?next=/syllabus/${s.slug}`} className="glass card-lift block h-full p-6">
                  <Icon size={26} style={{ color: SUBJECT_META[s.slug]?.color }} />
                  <h3 className="mt-4 font-display text-xl font-semibold">{s.name}</h3>
                  <p className="muted mt-1 text-sm">{s.chapters} chapters, {s.topics} topics and {s.questions} questions</p>
                  <span className="link mt-4 inline-flex items-center gap-1 text-sm">Open {s.name} <ArrowRight size={14} /></span>
                </Link>
              </Reveal>
            ); })}
          </div>
        </section>}

        {rules && <section id="plans" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-24 sm:px-6">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Free and premium</h2>
          <p className="muted mt-3 max-w-2xl">{rules.plans.enabled ? "Most of the platform is free. Premium access is given by the administrator; nothing is sold on this site." : "Everything is free right now. There is no paid plan, and no card is asked for."}</p>
          <div className="glass mt-10 overflow-x-auto p-2 sm:p-6"><table className="w-full min-w-[480px] text-sm"><thead><tr className="text-left"><th className="p-3">What you get</th><th className="p-3">Free</th>{rules.plans.enabled && <th className="p-3">Premium</th>}</tr></thead><tbody>
            {([["Notes, practice, past papers, revision and full mock tests", true, true], ...FEATURE_KEYS.map((k) => [FEATURE_LABEL[k], allowed(k, rules.plans, false), true] as const), ["AI requests each day, when AI help is on", String(rules.ai.dailyLimit), String(Math.max(rules.ai.dailyLimit, rules.plans.premiumAiLimit))]] as (readonly [string, boolean | string, boolean | string])[]).map(([l, free, paid]) => <tr key={l} className="border-t border-[var(--border)]"><td className="p-3">{l}</td>{[free, ...(rules.plans.enabled ? [paid] : [])].map((v, i) => <td key={i} className="p-3 font-semibold">{v === true ? <><Check size={17} className="text-emerald-500" aria-hidden /><span className="sr-only">Included</span></> : v === false ? "Not included" : v}</td>)}</tr>)}
          </tbody></table></div>
        </section>}

        <section id="how" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-24 sm:px-6">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map((s, i) => (
              <li key={s.title}><Reveal i={i}>
                <div className="flex items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-electric-600 font-display font-bold text-white">{i + 1}</span><span className="h-px flex-1 bg-gradient-to-r from-electric-500/50 to-transparent" /></div>
                <h3 className="mt-4 flex items-center gap-2 font-display font-semibold"><s.icon size={16} className="text-violet-500" /> {s.title}</h3><p className="muted mt-1 text-sm">{s.text}</p>
              </Reveal></li>
            ))}
          </ol>
        </section>

        <section id="about" className="mx-auto max-w-7xl scroll-mt-20 px-4 pt-24 sm:px-6">
          <Reveal className="glass grid gap-8 p-8 sm:p-12 lg:grid-cols-[1.4fr_1fr] lg:items-center">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight">About JEE EDGE</h2>
              <p className="muted mt-4 max-w-2xl">JEE EDGE 100 brings the parts of JEE preparation that usually live in five different places into one: notes, questions, revision, mock tests and a plan. Every formula says when it works and when it does not. Every answer comes with its reasoning.</p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end"><Link href={home ?? "/register"} className="btn-primary !px-6 !py-3">{home ? "Open my dashboard" : "Get Started"}</Link><Link href="/contact" className="btn-ghost !px-6 !py-3">Contact us</Link></div>
          </Reveal>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
