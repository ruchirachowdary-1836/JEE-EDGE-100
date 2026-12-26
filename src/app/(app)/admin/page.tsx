import Link from "next/link";
import { Activity, ClipboardList, FolderOpen, Hourglass, KeyRound, Layers, Mail, UserPlus, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { platformStats } from "@/lib/platform";
import { db } from "@/lib/db";
import { ensureTimetable, SCHEDULED } from "@/lib/timetable";
import { stateOf, when } from "@/lib/timetable-plan";
import { Card, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { BarSeries, ColoredBars } from "@/components/charts";
import { CountUp } from "@/components/motion";
import { hours } from "@/components/focus/format";
import { fmtDate, SUBJECT_META } from "@/lib/utils";

export const metadata = { title: "Admin dashboard" };

export default async function AdminDashboard() {
  await requireUser("ADMIN");
  await ensureTimetable();
  const now = new Date();
  const [s, papers] = await Promise.all([platformStats(), db.mockExam.findMany({ where: { ...SCHEDULED, closesAt: { gt: now } }, orderBy: [{ opensAt: "asc" }, { id: "asc" }], take: 6, select: { id: true, title: true, publishStatus: true, opensAt: true, closesAt: true, _count: { select: { items: true } } } })]);
  const type: Record<string, string> = { FORMULA: "Formulas", CONCEPT: "Concepts", REACTION: "Reactions", NOTE: "From notes" };
  return (
    <div className="space-y-6">
      <PageHeader title="Admin dashboard" subtitle="Real student activity. Sample students and administrators are not counted."
        actions={<><Link href="/admin/materials" className="btn-ghost"><FolderOpen size={16} /> Add material</Link><Link href="/admin/flashcards" className="btn-ghost"><Layers size={16} /> Add flashcard</Link><Link href="/admin/questions" className="btn-primary"><ClipboardList size={16} /> Questions</Link></>} />
      {(s.resets > 0 || s.messages > 0) && (
        <div className="flex flex-wrap gap-3">
          {s.resets > 0 && <Link href="/admin/accounts" className="card card-lift flex items-center gap-2 !border-amber-500/60 px-4 py-3 text-sm font-semibold"><KeyRound size={16} className="text-amber-500" /> {s.resets} password reset {s.resets === 1 ? "request" : "requests"}</Link>}
          {s.messages > 0 && <Link href="/admin/messages" className="card card-lift flex items-center gap-2 !border-electric-500/60 px-4 py-3 text-sm font-semibold"><Mail size={16} className="text-electric-500" /> {s.messages} new {s.messages === 1 ? "message" : "messages"}</Link>}
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={<Users size={18} />} label="Registered" value={<CountUp value={s.students} />} hint={<Link href="/admin/students" className="link">See students</Link>} />
        <Stat icon={<UserPlus size={18} />} label="Joined in 7 days" value={<CountUp value={s.newStudents} />} />
        <Stat icon={<Activity size={18} />} label="Active in 7 days" value={<CountUp value={s.active} />} hint={s.students ? `${Math.round((s.active / s.students) * 100)}% of students` : undefined} />
        <Stat icon={<Hourglass size={18} />} label="Focus sessions" value={<CountUp value={s.focusSessions} />} hint={hours(s.focusSec)} />
      </div>
      <Card>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="h2">Next papers</h2><Link href="/admin/timetable" className="link text-sm">Test timetable</Link></div>
        {papers.length ? <ul className="grid gap-x-8 gap-y-2 text-sm md:grid-cols-2">{papers.map((p) => { const state = stateOf(p, now); return <li key={p.id} className="flex flex-wrap justify-between gap-x-3"><Link href={`/papers/${p.id}`} className="font-semibold hover:underline">{p.title}</Link><span className={state === "HOLD" ? "text-amber-600 dark:text-amber-300" : "muted"}>{state === "HOLD" ? "On hold" : state === "OPEN" ? `Open until ${when(p.closesAt!)}` : `Opens ${when(p.opensAt!)}`}</span></li>; })}</ul> : <p className="muted text-sm">The timetable has ended.</p>}
      </Card>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><h2 className="h2 mb-3">Answers per day</h2>{s.daily.some((d) => d.answers) ? <BarSeries data={s.daily} xKey="day" bars={[{ key: "answers", name: "Answers", color: "#b83a55" }]} /> : <p className="muted py-16 text-center text-sm">No answers in the last 14 days.</p>}</Card>
        <Card>
          <h2 className="h2 mb-3">Subject engagement</h2>
          <p className="muted mb-4 text-xs">Last 30 days</p>
          <ul className="space-y-4">{s.bySubject.map((x) => { const max = Math.max(1, ...s.bySubject.map((y) => y.answers)); return (
            <li key={x.slug}><div className="mb-1 flex flex-wrap justify-between gap-x-3 text-sm"><span className="font-semibold">{x.name}</span><span className="muted">{x.answers} answers, {x.students} {x.students === 1 ? "student" : "students"}</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"><div className="bar-in h-full rounded-full" style={{ width: `${(x.answers / max) * 100}%`, background: SUBJECT_META[x.slug]?.color }} /></div></li>
          ); })}</ul>
        </Card>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="h2 mb-1">Quiz performance</h2><p className="muted mb-3 text-xs">Share of correct answers, last 30 days</p>
          {s.bySubject.some((x) => x.answers) ? <ColoredBars data={s.bySubject.filter((x) => x.answers).map((x) => ({ name: x.name, value: x.accuracy, color: SUBJECT_META[x.slug]?.color ?? "#b83a55" }))} height={180} /> : <p className="muted py-10 text-center text-sm">No answers yet.</p>}
          <p className="mt-3 border-t border-[var(--border)] pt-3 text-sm"><strong>{s.exams}</strong> {s.exams === 1 ? "exam" : "exams"} finished{s.examAverage !== null && <>, average <strong>{s.examAverage}%</strong></>}. <Link href="/admin/results" className="link">Marks</Link></p>
        </Card>
        <Card>
          <h2 className="h2 mb-3">Flashcards and progress</h2>
          <ProgressBar value={s.cardsMet ? Math.round((s.cardsMastered / s.cardsMet) * 100) : 0} label={`${s.cardsMastered} mastered of ${s.cardsMet} studied`} color="bg-emerald-500" />
          <ul className="mt-4 space-y-2 text-sm">
            {s.topCards.map((c) => <li key={c.type} className="flex justify-between"><span className="muted">{type[c.type]} mastered</span><strong>{c.n}</strong></li>)}
            <li className="flex justify-between"><span className="muted">Topics marked studied</span><strong>{s.notesDone}</strong></li>
            <li className="flex justify-between"><span className="muted">Topics mastered</span><strong>{s.topicsMastered}</strong></li>
          </ul>
        </Card>
        <Card>
          <h2 className="h2 mb-3">Latest student activity</h2>
          {s.recent.length ? <ul className="space-y-2 text-sm">{s.recent.map((e) => <li key={e.id} className="flex justify-between gap-2"><span className="min-w-0 truncate"><Link href={`/admin/students/app/${e.user.id}`} className="link">{e.user.name}</Link> <span className="muted">{e.label}</span></span><span className="muted shrink-0 text-xs">{fmtDate(e.createdAt)}</span></li>)}</ul> : <p className="muted text-sm">Nothing yet.</p>}
        </Card>
      </div>
    </div>
  );
}
