import Link from "next/link";
import { Award, CheckCircle2, Circle } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { challengeFor, missionsFor, IMPROVE_MIN, improvementBoard, monthlyBoard, personalBests, weeklyBoard } from "@/lib/challenges";
import { chapterScores, masteryFor } from "@/lib/learn";
import { Card, PageHeader, ProgressBar } from "@/components/ui";
import { Panels } from "@/components/Panels";
import { cn, SUBJECT_META } from "@/lib/utils";
import { ChallengeSet } from "./ChallengeSet";
import type { QType } from "@/lib/advanced";

export const metadata = { title: "Challenges" };
const BADGES = [{ min: 85, name: "Gold", cls: "from-amber-300 to-yellow-600" }, { min: 70, name: "Silver", cls: "from-slate-200 to-slate-500" }, { min: 50, name: "Bronze", cls: "from-orange-300 to-amber-800" }];

const SPAN = [["week", "This week"], ["month", "This month"], ["better", "Most improved"]] as const;

export default async function Challenges({ searchParams: p }: { searchParams: { board?: string; subject?: string } }) {
  const span = SPAN.find(([k]) => k === p.board)?.[0] ?? "week", subject = p.subject && SUBJECT_META[p.subject] ? p.subject : undefined;
  const link = (b: string, s?: string) => `/challenges?${new URLSearchParams({ board: b, ...(s ? { subject: s } : {}) })}`;
  const tab = (on: boolean) => cn("btn-ghost !py-1.5 text-xs", on && "!border-electric-500 !text-electric-600 dark:!text-electric-300");
  const user = await requireUser();
  const [daily, weekly, missions, board, bests, mastery, better] = await Promise.all([challengeFor(user.id, "daily"), challengeFor(user.id, "weekly"), missionsFor(user.id), span === "month" ? monthlyBoard(subject) : weeklyBoard(subject), personalBests(user.id), masteryFor(user.id), span === "better" ? improvementBoard() : []]);
  const chapters = [...chapterScores(mastery).values()].filter((c) => c.tried > 0).sort((a, b) => b.score - a.score);
  const badges = chapters.flatMap((c) => { const b = BADGES.find((x) => c.score >= x.min); return b ? [{ ...c, badge: b }] : []; });
  const next = chapters.filter((c) => c.score < 50).slice(0, 4), mine = board.find((r) => r.userId === user.id);
  const cards = (list: typeof daily) => list.map((x) => ({ answer: x.answer, question: { ...x.question, type: x.question.type as QType } }));
  return (
    <div className="space-y-8">
      <PageHeader title="Challenges" subtitle="The same questions for every student. Points come from questions solved, never from time spent." />
      <section><h2 className="h2 mb-3">Today&apos;s missions</h2><ul className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{missions.map((m) => <li key={m.key}><Link href={m.href} className={cn("card card-lift block h-full p-4", m.done && "border-emerald-500/50")}><span className="flex items-center gap-2 text-sm font-semibold">{m.done ? <CheckCircle2 size={17} className="text-emerald-500" /> : <Circle size={17} className="muted" />}{m.title}</span><span className="mt-3 block"><ProgressBar value={Math.round((m.value / m.goal) * 100)} color={m.done ? "bg-emerald-500" : undefined} /></span><span className="muted mt-1 block text-xs">{m.value} of {m.goal}</span></Link></li>)}</ul></section>
      <Panels label="Challenges" initial={p.board ? "board" : undefined} panels={[
        { key: "daily", label: "Daily challenge", content: <ChallengeSet items={cards(daily)} ends="New questions at midnight." /> },
        { key: "weekly", label: "Weekly challenge", content: <ChallengeSet items={cards(weekly)} ends="Harder questions. New ones every Monday." /> },
        { key: "board", label: "Leaderboard", content: <Card>
          <div className="mb-3 flex flex-wrap gap-2">{SPAN.map(([k, l]) => <Link key={k} href={link(k, k === "better" ? undefined : subject)} className={tab(k === span)} aria-current={k === span ? "true" : undefined}>{l}</Link>)}</div>
          {span !== "better" && <div className="mb-4 flex flex-wrap gap-2"><Link href={link(span)} className={tab(!subject)}>All subjects</Link>{Object.entries(SUBJECT_META).map(([k, m]) => <Link key={k} href={link(span, k)} className={tab(subject === k)}>{m.name}</Link>)}</div>}
          <h2 className="h2">{SPAN.find(([k]) => k === span)![1]}{subject && span !== "better" && `, ${SUBJECT_META[subject].name}`}</h2><p className="muted mb-4 text-sm">{span === "better" ? `Accuracy on new questions in the last 14 days against the 14 days before. You need ${IMPROVE_MIN} new questions in each.` : "Each question you solve for the first time gives points equal to its level, 1 to 5. Repeats give none."}</p>
          {span === "better" ? (better.length ? <ol className="space-y-1 text-sm">{better.filter((r) => r.rank <= 20 || r.userId === user.id).map((r) => <li key={r.userId} className={cn("grid grid-cols-[40px_1fr_auto] gap-3 rounded-lg px-3 py-2", r.userId === user.id && "bg-electric-500/15 font-semibold")}><span>{r.rank}</span><span>{r.name}{r.userId === user.id && " (you)"}</span><span>up {r.gain} points, {r.before}% to {r.now}%</span></li>)}</ol> : <p className="text-sm">Nobody has enough answers in both fortnights yet.</p>) : board.length ? <ol className="space-y-1 text-sm">{[...board.slice(0, 20), ...(mine && mine.rank > 20 ? [mine] : [])].map((r) => <li key={r.userId} className={cn("grid grid-cols-[40px_1fr_auto] gap-3 rounded-lg px-3 py-2", r.userId === user.id && "bg-electric-500/15 font-semibold")}><span>{r.rank}</span><span>{r.name}{r.userId === user.id && " (you)"}</span><span>{r.points} points, {r.solved} solved</span></li>)}</ol> : <p className="text-sm">No points yet.</p>}
          <p className="muted mt-4 text-xs"><Link href="/settings" className="link">Choose whether your name shows here</Link></p></Card> },
        { key: "badges", label: "Badges and bests", content: <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <Card><h2 className="h2">Chapter badges</h2><p className="muted mb-4 text-sm">Bronze at a chapter score of 50, silver at 70, gold at 85. A badge goes away if your score drops.</p>
            {badges.length ? <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">{badges.map((c) => <li key={c.slug} className="text-center"><span className={cn("mx-auto grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br text-white shadow-lg", c.badge.cls)}><Award size={24} /></span><span className="mt-2 block text-sm font-semibold">{c.name}</span><span className="muted text-xs">{c.badge.name}, {c.score}</span></li>)}</ul> : <p className="text-sm">No badges yet.</p>}
            {next.length > 0 && <div className="mt-6 space-y-3"><h3 className="text-sm font-semibold">Closest to bronze</h3>{next.map((c) => <Link key={c.slug} href={`/chapter/${c.slug}`} className="block"><span className="mb-1 flex justify-between text-sm"><span><span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: SUBJECT_META[c.subject].color }} />{c.name}</span><span className="muted">{c.score} of 50</span></span><ProgressBar value={c.score * 2} /></Link>)}</div>}</Card>
          <Card className="self-start"><h2 className="h2 mb-3">Personal bests</h2><dl className="space-y-3 text-sm">{([["Longest streak", `${bests.streak} ${bests.streak === 1 ? "day" : "days"}`], ["Most solved in a day", bests.day], ["Best test", bests.mock === null ? "none yet" : `${bests.mock}% of marks`], ["Formula Arena", bests.arena ?? "none yet"]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="muted">{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl><Link href="/arena" className="btn-ghost mt-4 w-full">Formula Arena</Link></Card></div> },
      ]} />
    </div>
  );
}
