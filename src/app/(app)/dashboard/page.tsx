import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, BookOpen, CalendarClock, FileText, CheckCircle2, Dumbbell, Flame, Hourglass, Layers, Lock, NotebookPen, PlayCircle, Repeat, Sigma, TrendingDown, TrendingUp, Trophy, Zap } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { syllabusWithStats, examDateFor, weakStrong } from "@/lib/queries";
import { achievementsFor, activityFor, chaptersDone, weekFor } from "@/lib/study";
import { levelFor, xpTotal } from "@/lib/xp";
import { focusView, loadTimer, settle } from "@/lib/focus-server";
import { Card, ProgressRing, ProgressBar, SubjectChip } from "@/components/ui";
import { BarSeries, LineSeries } from "@/components/charts";
import { Panels } from "@/components/Panels";
import { CountUp } from "@/components/motion";
import { FocusWidget } from "@/components/focus/FocusWidget";
import { hours } from "@/components/focus/format";
import { MISTAKE_LABELS, SUBJECT_META, startOfIstDay, daysBetween, fmtDate, istDay, cn } from "@/lib/utils";
import { AchievementToast } from "./AchievementToast";
import { TaskList } from "./TaskList";
import { ActionPlan } from "./ActionPlan";
import { dailyFor } from "@/lib/daily-server";
import { readinessFor } from "@/lib/readiness-server";
import { ReadinessPanel } from "@/components/ReadinessPanel";
import { Announcements } from "./Announcements";
import { IdCard } from "./IdCard";
import { rollFor } from "@/lib/roll";
import { ensureTimetable } from "@/lib/timetable";
import { when } from "@/lib/timetable-plan";
import { masteryFor, nextTopics, recoveryList } from "@/lib/learn";
import { missionsFor } from "@/lib/challenges";

export const metadata = { title: "Dashboard" };

const KIND: Record<string, string> = { NOTES: "Notes", GYM: "Practice", PYQ: "PYQ", MOCK: "Mock test", REVISION: "Revision", FOCUS: "Focus", STUDIO: "Lesson" };

function Tile({ icon, label, children, foot, i }: { icon: ReactNode; label: string; children: ReactNode; foot?: ReactNode; i: number }) {
  return (
    <div className="card fade-up min-w-0 p-4" style={{ "--i": i } as CSSProperties}>
      <div className="muted flex items-center gap-1.5 text-xs font-semibold">{icon}{label}</div>
      <div className="mt-1 font-display text-2xl font-bold">{children}</div>
      {foot && <div className="muted mt-1.5 text-xs">{foot}</div>}
    </div>
  );
}

export default async function Dashboard() {
  const user = await requireUser();
  const uid = user.id, now = new Date(), todayStart = startOfIstDay();
  const { timer } = await settle(await loadTimer(uid));
  const [subjects, exam, todayAttempts, totals, mocks, marks, dueCards, dueMistakes, events, plan, activity, week, focus, subjectRows, about, news, posted, topics, missions, ready, tests, slips] = await Promise.all([
    syllabusWithStats(uid),
    examDateFor(uid),
    db.attempt.count({ where: { userId: uid, createdAt: { gte: todayStart } } }),
    db.attempt.groupBy({ by: ["isCorrect"], where: { userId: uid }, _count: true }),
    db.mockAttempt.findMany({ where: { userId: uid, status: "SUBMITTED" }, orderBy: { submittedAt: "desc" }, take: 10, select: { score: true } }),
    db.reviewCard.groupBy({ by: ["mark"], where: { userId: uid }, _count: true }),
    db.reviewCard.count({ where: { userId: uid, dueAt: { lte: now }, OR: [{ mark: null }, { mark: "REVISION" }] } }),
    db.mistakeEntry.count({ where: { userId: uid, resolved: false, nextReviewAt: { lte: now } } }),
    db.studyEvent.findMany({ where: { userId: uid }, orderBy: { createdAt: "desc" }, take: 40 }),
    db.studyPlan.findFirst({ where: { userId: uid, active: true }, include: { tasks: { orderBy: [{ day: "asc" }] } } }),
    activityFor(uid),
    weekFor(uid),
    focusView(timer),
    db.subject.findMany({ select: { id: true, slug: true } }),
    db.user.findUnique({ where: { id: uid }, select: { className: true, school: true, rollNo: true } }),
    db.announcement.findMany({ where: { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }, orderBy: { createdAt: "desc" }, take: 3, select: { id: true, title: true, body: true } }),
    db.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 3, select: { id: true, title: true, createdAt: true } }),
    masteryFor(uid),
    missionsFor(uid),
    readinessFor(uid),
    db.mockExam.findMany({ where: { publishStatus: "PUBLISHED", ownerId: null, closesAt: { gt: now }, opensAt: { not: null }, attempts: { none: { userId: uid } } }, orderBy: { opensAt: "asc" }, take: 7, select: { id: true, title: true, opensAt: true, closesAt: true, durationMin: true, paper: true } }),
    db.mistakeEntry.groupBy({ by: ["category"], where: { userId: uid, resolved: false }, _count: true }),
  ]);
  const rollNo = about?.className && about.school ? about.rollNo ?? (await rollFor(uid)) : null;
  const daily = await dailyFor(uid, topics);
  const moveDays = [1, 2, 3, 7].map((d) => { const at = new Date(Date.now() + d * 86400_000); return { value: istDay(at), label: d === 1 ? "Tomorrow" : fmtDate(at) }; });
  const slipTotal = slips.reduce((a, s) => a + s._count, 0);
  const fix = recoveryList(topics)[0], next = fix ?? nextTopics(topics, 1)[0];
  const lastBySubject = Object.fromEntries(await Promise.all(subjectRows.map(async (s) => [s.slug, (await db.attempt.findFirst({ where: { userId: uid, question: { subjectId: s.id } }, orderBy: { createdAt: "desc" }, select: { createdAt: true, question: { select: { chapter: { select: { name: true } } } } } }))] as const)));

  const answered = totals.reduce((a, t) => a + t._count, 0), correct = totals.find((t) => t.isCorrect)?._count ?? 0;
  const daysLeft = Math.max(0, daysBetween(now, exam.date));
  const allTopics = subjects.flatMap((s) => s.chapters.flatMap((c) => c.topics));
  const overall = Math.round((allTopics.filter((t) => t.stat.notesDone).length / Math.max(1, allTopics.length)) * 100);
  const { weak, strong, rated } = weakStrong(subjects);
  const target = exam.profile?.dailyQuestionTarget ?? 60;
  // the stored streak is only updated by study, so a broken one must not be shown as alive
  const yesterday = istDay(new Date(Date.now() - 86400_000));
  const streak = exam.profile && (exam.profile.lastActiveDay === istDay() || exam.profile.lastActiveDay === yesterday) ? exam.profile.streak : 0;
  const longest = exam.profile?.longestStreak ?? 0;

  const xp = xpTotal(activity), level = levelFor(xp);
  const awards = await achievementsFor(uid, { ...activity, longestStreak: longest, chaptersDone: chaptersDone(subjects) });
  const nextAwards = awards.filter((a) => !a.unlocked).sort((a, b) => b.value / b.goal - a.value / a.goal).slice(0, 2);
  const mark = (m: string) => marks.find((x) => x.mark === m)?._count ?? 0;

  const seen = new Set<string>();
  const recent = events.filter((e) => (seen.has(e.href) ? false : (seen.add(e.href), true)));
  const resume = recent.filter((e) => ["NOTES", "GYM", "STUDIO"].includes(e.kind)).slice(0, 3);
  const cont = resume[0] ?? recent[0];

  const planDay = plan ? daysBetween(startOfIstDay(plan.startDate), todayStart) + 1 : 0;
  const todayTasks = plan?.tasks.filter((t) => t.day === planDay) ?? [];
  const nextTasks = plan?.tasks.filter((t) => t.day > planDay && !t.completedAt && t.kind !== "BUFFER").slice(0, 3) ?? [];
  const mockData = [...mocks].reverse().map((m, i) => ({ name: `#${i + 1}`, score: m.score ?? 0 }));

  const due = dueCards + dueMistakes;
  const actions = [
    { href: "/syllabus", title: "Learn a chapter", text: "Notes and lessons for every chapter", Icon: BookOpen, tint: "bg-sky-500/15 text-sky-600 dark:text-sky-300" },
    { href: "/gym", title: "Practise questions", text: "By topic, from easy to hard", Icon: Dumbbell, tint: "bg-violet-500/15 text-violet-600 dark:text-violet-300" },
    { href: "/pyq", title: "Solve a past paper", text: "JEE Main papers by year", Icon: FileText, tint: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
    { href: "/revision", title: "Revise", text: due ? `${due} ${due === 1 ? "item" : "items"} due now` : "Flashcards, mistakes and summaries", Icon: Repeat, tint: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  ];

  return (
    <div className="space-y-10">
      <AchievementToast items={awards.filter((a) => a.isNew)} />

      <Announcements items={news} />

      <div className={cn("grid grid-cols-1 gap-6", user.role === "STUDENT" && "xl:grid-cols-[minmax(0,1fr)_360px]")}>
      <div className="card bg-hero card-pad flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="h1">Welcome back, {user.name.split(" ")[0]}</h1>
          <p className="muted mt-1 text-sm">{[about?.className, about?.school].filter(Boolean).join(" · ") || <Link href="/settings" className="link">Complete your profile</Link>}</p>
          <Link href={cont?.href ?? "/syllabus"} className="btn-primary mt-5 max-w-full !px-5 !py-3"><PlayCircle size={18} className="shrink-0" /> <span className="truncate">{cont ? `Continue: ${cont.label}` : "Start your first chapter"}</span></Link>
        </div>
        <div className="shrink-0 sm:text-right">
          <div className="font-display text-5xl font-bold text-electric-600 dark:text-electric-300"><CountUp value={daysLeft} /></div>
          <div className="text-sm font-semibold">days to exam</div>
          <div className="muted text-xs">{fmtDate(exam.date)} · <Link href="/settings" className="link">change</Link></div>
        </div>
      </div>
      {user.role === "STUDENT" && <IdCard card={rollNo && about ? { name: user.name, rollNo, className: about.className, college: about.school } : null} />}
      </div>

      <section>
        <h2 className="h2 mb-3">What do you want to do?</h2>
        <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {actions.map(({ href, title, text, Icon, tint }) => (
            <Link key={href} href={href} className="card card-lift group flex items-center gap-4 p-5 xl:flex-col xl:items-start">
              <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl", tint)}><Icon size={22} /></span>
              <span className="min-w-0 flex-1"><span className="block font-display font-semibold">{title}</span><span className="muted block text-xs">{text}</span></span>
              <ArrowRight size={16} className="muted shrink-0 group-hover:translate-x-1 xl:absolute xl:right-5 xl:top-5" />
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="h2">Announcements</h2><Link href="/announcements" className="link shrink-0 whitespace-nowrap text-sm">All announcements</Link></div>
        <Card>{posted.length ? <ul className="-my-2 divide-y divide-[var(--border)]">{posted.map((a) => <li key={a.id}><Link href={`/announcements#${a.id}`} className="flex items-center justify-between gap-4 py-3 text-sm hover:underline"><span className="min-w-0 break-words font-semibold">{a.title}</span><span className="muted shrink-0 text-xs">{fmtDate(a.createdAt)}</span></Link></li>)}</ul> : <p className="muted text-sm">Nothing yet. News from the team will appear here.</p>}</Card>
      </section>

      <section>
        <h2 className="h2 mb-3">Today</h2>
        <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2"><h3 className="h2">Daily action plan</h3><p className="muted mb-4 text-sm">Chosen from your reviews, mistakes, weak topics, plan and tests. Tasks tick off as your work is saved.</p><ActionPlan initial={daily} days={moveDays} /></Card>
          <Card className="space-y-6"><ReadinessPanel r={ready.MAIN} parts={false} /><ReadinessPanel r={ready.ADVANCED} parts={false} /><p className="muted text-xs">A study measure from your own work here. It does not predict a rank. <Link href="/analytics#readiness" className="link">How it is worked out</Link></p></Card>
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="flex flex-col items-center text-center">
            <h3 className="h2 mb-3 self-start">Daily goal</h3>
            <ProgressRing value={Math.min(100, Math.round((todayAttempts / Math.max(1, target)) * 100))} size={150} stroke={12} label={<><CountUp value={todayAttempts} /><span className="muted text-sm font-medium"> / {target}</span></>} sub="questions" />
            <p className="mt-4 flex items-center gap-2 text-sm font-semibold"><Flame size={18} className="text-orange-500" /> {streak} {streak === 1 ? "day" : "days"} in a row</p>
            <p className="muted text-xs">Best so far: {longest} {longest === 1 ? "day" : "days"}</p>
          </Card>
        <Card>
          <div className="mb-3 flex items-center justify-between"><h2 className="h2">Study plan</h2><Link href="/plan" className="link shrink-0 whitespace-nowrap text-sm">Plan</Link></div>
          {!plan ? <div className="flex flex-col items-center gap-4 py-12 text-center"><p className="muted text-sm">A plan gives you a short list of tasks for each day.</p><Link href="/plan" className="btn-primary"><CalendarClock size={16} /> Make my study plan</Link></div>
            : todayTasks.length ? <TaskList tasks={todayTasks.map((t) => ({ id: t.id, title: t.title, minutes: t.minutes, done: !!t.completedAt }))} />
            : <p className="muted text-sm">Nothing is scheduled for today.</p>}
        </Card>
          <FocusWidget initial={focus} />
        </div>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {next && <Card><h3 className="h2 mb-1">Best next step</h3><p className="font-semibold">{next.name}</p><p className="muted mb-4 text-sm">{fix ? "You have missed questions here lately. A short set will help you fix it." : next.mastery.tries ? "You have started this one. Take it further." : "New to you, and you are ready for it."}</p><Link href={`/path/${next.slug}`} className="btn-primary">Practise it</Link></Card>}
          <Card className={next ? "lg:col-span-2" : "lg:col-span-3"}>
            <div className="mb-3 flex items-center justify-between"><h3 className="h2">Today&apos;s missions</h3><Link href="/challenges" className="link shrink-0 whitespace-nowrap text-sm">All challenges</Link></div>
            <ul className="grid gap-3 sm:grid-cols-2">{missions.map((m) => <li key={m.key}><Link href={m.href} className="block rounded-xl border border-[var(--border)] p-3 text-sm transition hover:border-electric-500"><span className="mb-2 flex justify-between gap-2"><span className="flex items-center gap-2 font-semibold">{m.done && <CheckCircle2 size={15} className="text-emerald-500" />}{m.title}</span><span className="muted">{m.value} / {m.goal}</span></span><ProgressBar value={Math.round((m.value / m.goal) * 100)} /></Link></li>)}</ul>
          </Card>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="h2">Subject Progress</h2><Link href="/syllabus" className="link shrink-0 whitespace-nowrap text-sm">Open syllabus</Link></div>
        <div className="grid gap-4 md:grid-cols-3">
          {subjects.map((s) => {
            const done = s.chapters.filter((c) => c.topics.length && c.studiedPct === 100).length, last = lastBySubject[s.slug];
            return (
              <Link key={s.slug} href={`/syllabus/${s.slug}`} className="card card-lift block p-5">
                <div className="flex items-center gap-4">
                  <ProgressRing value={s.studiedPct} size={76} stroke={7} color={SUBJECT_META[s.slug]?.color} />
                  <div className="min-w-0 text-sm"><SubjectChip slug={s.slug} /><div className="mt-2"><strong>{done}</strong> <span className="muted">{done === 1 ? "chapter" : "chapters"} completed</span></div><div><strong>{s.chapters.length - done}</strong> <span className="muted">remaining</span></div></div>
                </div>
                <p className="muted mt-3 truncate border-t border-[var(--border)] pt-3 text-xs">{last ? `Last practised ${last.question.chapter.name}, ${fmtDate(last.createdAt)}` : "No practice yet"}</p>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card><div className="mb-3 flex items-center justify-between"><h2 className="h2">Upcoming tests</h2><Link href="/exams" className="link text-sm">All tests</Link></div>{tests.length ? <ul className="space-y-2 text-sm">{tests.map((t) => <li key={t.id} className="flex justify-between gap-3"><span><span className="font-semibold">{t.title}</span><span className="muted block text-xs">{t.paper === "ADVANCED" ? "JEE Advanced" : "JEE Main"}, {t.durationMin} min</span></span><span className="muted shrink-0 text-right text-xs">{t.opensAt! <= now ? <>Open now<br />Closes {when(t.closesAt!)}</> : <>Opens {when(t.opensAt!)}</>}</span></li>)}</ul> : <p className="muted text-sm">No scheduled test is waiting. You can start a full mock at any time.</p>}</Card>
          <Card><div className="mb-3 flex items-center justify-between"><h2 className="h2">Open mistakes</h2><Link href="/mistakes" className="link text-sm">Mistake notebook</Link></div>{slipTotal ? <ul className="space-y-2">{slips.sort((a, b) => b._count - a._count).slice(0, 5).map((s) => <li key={s.category ?? "none"}><ProgressBar value={Math.round((s._count / slipTotal) * 100)} label={`${s.category ? MISTAKE_LABELS[s.category] : "Type not chosen"} (${s._count})`} color="bg-rose-500" /></li>)}</ul> : <p className="muted text-sm">No open mistakes. Questions you get wrong are kept here.</p>}</Card>
        </div>
        <h2 className="h2 mb-3">Your record</h2>
        <Panels label="Your record" panels={[
          { key: "activity", label: "Activity", content: <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="h2 mb-3">Continue Learning</h2>
          {resume.length ? <div className="space-y-2">{resume.map((e) => (
            <Link key={e.id} href={e.href} className="card-lift flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] px-3 py-3 text-sm"><span className="min-w-0"><span className="muted block text-xs">{KIND[e.kind] ?? e.kind}</span><span className="block truncate font-semibold">{e.label}</span></span><ArrowRight size={15} className="shrink-0" /></Link>
          ))}</div> : <p className="muted text-sm">Open a topic in the <Link href="/syllabus" className="link">syllabus</Link> and it will be waiting here next time.</p>}
        </Card>
        <Card>
          <h2 className="h2 mb-3">Recent Activity</h2>
          {recent.length ? <ul className="space-y-1">{recent.slice(0, 7).map((e) => <li key={e.id}><Link href={e.href} className="flex justify-between gap-2 rounded-lg px-2 py-1.5 text-sm transition hover:bg-[var(--surface-2)]"><span className="truncate">{e.label}</span><span className="muted shrink-0 text-xs">{KIND[e.kind] ?? e.kind}</span></Link></li>)}</ul> : <p className="muted text-sm">Your notes, practice, focus sessions and tests will appear here.</p>}
        </Card>
        <Card>
          <h2 className="h2 mb-3">Upcoming Study Goals</h2>
          <ul className="space-y-3 text-sm">
            {nextTasks.map((t) => <li key={t.id} className="flex items-start gap-2"><CalendarClock size={15} className="mt-0.5 shrink-0 text-electric-500" /><span>{t.title}<span className="muted block text-xs">{t.day - planDay === 1 ? "Tomorrow" : `In ${t.day - planDay} days`}</span></span></li>)}
            {nextAwards.map((a) => <li key={a.key}><div className="mb-1 flex justify-between gap-2"><span className="flex items-center gap-2"><Trophy size={15} className="text-violet-500" /> {a.text}</span><span className="muted whitespace-nowrap text-xs">{a.value} / {a.goal}</span></div><ProgressBar value={Math.round((a.value / a.goal) * 100)} color="bg-violet-500" /></li>)}
          </ul>
        </Card>
          </div> },
          { key: "performance", label: "Performance", content: <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Tile i={0} icon={<CheckCircle2 size={14} />} label="Accuracy" foot={answered ? `${correct} of ${answered} answers correct` : "No answers yet"}>{answered ? <CountUp value={Math.round((correct / answered) * 100)} suffix="%" /> : "—"}</Tile>
              <Tile i={1} icon={<BookOpen size={14} />} label="Syllabus studied" foot={<ProgressBar value={overall} />}><CountUp value={overall} suffix="%" /></Tile>
              <Tile i={2} icon={<Hourglass size={14} />} label="Focus time" foot={`Today: ${hours(focus.today.seconds)}`}>{hours(focus.total.seconds)}</Tile>
              <Tile i={3} icon={<Zap size={14} className="text-violet-500" />} label={`Level ${level.level}`} foot={<ProgressBar value={level.pct} color="bg-violet-500" />}><CountUp value={xp} suffix=" XP" /></Tile>
            </div>
      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="h2">Performance Analytics</h2><Link href="/analytics" className="link shrink-0 whitespace-nowrap text-sm">Full analytics</Link></div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card><h3 className="mb-2 font-semibold">This week</h3>{week.some((d) => d.questions || d.minutes) ? <BarSeries data={week} xKey="day" bars={[{ key: "questions", name: "Questions", color: "#b83a55" }, { key: "minutes", name: "Focus minutes", color: "#c07f1c" }]} height={220} /> : <p className="muted py-10 text-center text-sm">No study recorded in the last 7 days.</p>}</Card>
          <Card><div className="mb-2 flex justify-between"><h3 className="font-semibold">Mock test scores</h3><Link href="/exams" className="link shrink-0 whitespace-nowrap text-sm">Tests</Link></div>{mockData.length ? <LineSeries data={mockData} xKey="name" lines={[{ key: "score", color: "#b83a55", name: "Score" }]} yMax={Math.max(300, ...mockData.map((m) => m.score))} height={220} /> : <p className="muted py-10 text-center text-sm">Take your first mock test to see your scores.</p>}</Card>
          <Card>
            <h3 className="mb-2 font-semibold">Weak and strong chapters</h3>
            {rated === 0 ? <p className="muted text-sm">Answer at least 4 questions in a chapter to see it rated here.</p> : (
              <div className="space-y-4">
                {([["Needs work", weak, TrendingDown, "text-rose-600 dark:text-rose-400", "No chapter below 70%."], ["Strong", strong, TrendingUp, "text-emerald-600 dark:text-emerald-400", "None yet."]] as const).map(([l, list, Icon, cls, none]) => (
                  <div key={l}><div className={cn("mb-1 flex items-center gap-1 text-xs font-bold", cls)}><Icon size={14} /> {l}</div>{list.length ? list.slice(0, 4).map((c) => <Link key={c.id} href={`/chapter/${c.slug}`} className="flex justify-between py-1 text-sm hover:underline"><span>{c.name}</span><span className="font-semibold">{c.accuracy}%</span></Link>) : <p className="muted text-sm">{none}</p>}</div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </section>
          </div> },
          { key: "revision", label: "Revision", content: <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between"><h2 className="h2">Flashcard Decks</h2><Link href="/flashcards" className="link shrink-0 whitespace-nowrap text-sm">All decks</Link></div>
          <div className="mb-4 grid grid-cols-3 text-center">
            {([[mark("MASTERED"), "mastered"], [mark("REVISION"), "for revision"], [dueCards, "due now"]] as const).map(([n, l]) => <div key={l}><div className="font-display text-2xl font-bold"><CountUp value={n} /></div><div className="muted text-xs">{l}</div></div>)}
          </div>
          <div className="flex flex-wrap gap-2">{subjects.map((s) => <Link key={s.slug} href={`/flashcards?subject=${s.slug}`} className="btn-ghost flex-1 !px-3 !text-xs"><Layers size={14} style={{ color: SUBJECT_META[s.slug]?.color }} /> {s.name}</Link>)}</div>
        </Card>
        <Card>
          <h2 className="h2 mb-3">Quick Revision</h2>
          <div className="space-y-1 text-sm">
            {([["/revision", "Flashcards due", Repeat, dueCards], ["/mistakes", "Mistakes to re-attempt", NotebookPen, dueMistakes], ["/formulas", "Formula sheet", Sigma, null], ["/pyq", "Previous-year questions", Dumbbell, null]] as const).map(([href, l, Icon, n]) => <Link key={href} href={href} className="flex items-center justify-between rounded-lg px-2 py-2 transition hover:bg-[var(--surface-2)]"><span className="flex items-center gap-2"><Icon size={15} /> {l}</span>{n === null ? <ArrowRight size={14} /> : <strong>{n}</strong>}</Link>)}
          </div>
        </Card>
          </div> },
          { key: "achievements", label: "Achievements", content: 
        <Card className="lg:col-span-2">
          <h2 className="h2 mb-3">Achievements</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">{awards.map((a) => (
            <li key={a.key} className={cn("flex flex-col items-center text-center", !a.unlocked && "opacity-60")}>
              <span className={cn("mb-1.5 grid h-12 w-12 place-items-center rounded-full", a.unlocked ? "bg-gradient-to-br from-electric-500 to-violet-600 text-white shadow-lg shadow-violet-500/30" : "border border-dashed border-[var(--border)]")}>{a.unlocked ? <Trophy size={20} /> : <Lock size={16} />}</span>
              <span className="text-xs font-semibold">{a.title}</span><span className="muted text-[11px] leading-tight">{a.text}</span><span className="sr-only">{a.unlocked ? "unlocked" : "locked"}</span>
            </li>
          ))}</ul>
        </Card> },
        ]} />
      </section>
    </div>
  );
}
