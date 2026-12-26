import Link from "next/link";
import type { ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { chapterScores, masteryFor } from "@/lib/learn";
import { LEVELS } from "@/lib/mastery";
import { accurateButSlow, byDifficulty, calendar, estimate, marksLost, oftenSkipped, paceAccuracy, revisionEffect, selection, steadiness, timeSinks, type Ans, type MockAns } from "@/lib/insights";
import { answersOpen, type ExamSummary, type MockPattern } from "@/lib/exam";
import { readinessFor } from "@/lib/readiness-server";
import { accessFor } from "@/lib/entitlements";
import { ReadinessPanel } from "@/components/ReadinessPanel";
import { maxMarks } from "@/lib/scoring";
import { Card, PageHeader, ProgressBar, ProgressRing, Stat } from "@/components/ui";
import { BarSeries, ColoredBars, LineSeries, RadarMastery } from "@/components/charts";
import { Panels } from "@/components/Panels";
import { cn, SUBJECT_META, fmtDate, fmtDuration, istDay } from "@/lib/utils";

export const metadata = { title: "Rank Analytics" };
const SUBJECTS = Object.keys(SUBJECT_META);
const None = ({ children }: { children: ReactNode }) => <p className="muted text-sm">{children}</p>;
function List({ title, hint, rows, none }: { title: string; hint: string; rows: { key: string; href: string; name: string; value: string }[]; none: string }) {
  return <Card><h3 className="font-semibold">{title}</h3><p className="muted mb-3 text-xs">{hint}</p>{rows.length ? <ul className="space-y-1 text-sm">{rows.map((r) => <li key={r.key}><Link href={r.href} className="flex justify-between gap-3 rounded-lg px-2 py-1.5 hover:bg-[var(--surface-2)]"><span>{r.name}</span><span className="shrink-0 font-semibold">{r.value}</span></Link></li>)}</ul> : <None>{none}</None>}</Card>;
}

export default async function AnalyticsPage() {
  const user = await requireUser(), uid = user.id;
  const [mastery, attempts, mocks, repeated, revisions, totals, ready, trail, access] = await Promise.all([
    masteryFor(uid),
    db.attempt.findMany({ where: { userId: uid }, orderBy: { createdAt: "asc" }, select: { isCorrect: true, timeTakenSec: true, createdAt: true, questionId: true, question: { select: { approxTimeSec: true, level: true, difficulty: true, subject: { select: { slug: true } }, chapter: { select: { slug: true, name: true } }, topic: { select: { slug: true, name: true } } } } } }),
    db.mockAttempt.findMany({ where: { userId: uid, status: "SUBMITTED", score: { not: null } }, orderBy: { submittedAt: "asc" }, include: { mockExam: { select: { title: true, pattern: true, ranked: true, closesAt: true, durationMin: true } }, responses: { select: { isCorrect: true, marks: true, timeSpentSec: true, questionId: true } } } }),
    db.mistakeEntry.findMany({ where: { userId: uid, resolved: false, OR: [{ category: "CONCEPTUAL" }, { occurrences: { gt: 1 } }] }, orderBy: { occurrences: "desc" }, take: 6, select: { occurrences: true, question: { select: { id: true, conceptTested: true, topic: { select: { name: true, slug: true } } } } } }),
    db.studyEvent.findMany({ where: { userId: uid, kind: "REVISION", createdAt: { gte: new Date(Date.now() - 28 * 86400_000) } }, select: { createdAt: true } }),
    Promise.all([db.formula.count({ where: { publishStatus: "PUBLISHED" } }), db.reviewCard.count({ where: { userId: uid, cardType: "FORMULA", intervalDays: { gte: 7 } } })]),
    readinessFor(uid),
    db.readinessSnapshot.findMany({ where: { userId: uid }, orderBy: { day: "desc" }, take: 120, select: { exam: true, day: true, score: true } }),
    accessFor(uid),
  ]);
  const scoreDays = [...new Set(trail.map((t) => t.day))].sort().slice(-60).map((day) => ({ day: day.slice(5), Main: trail.find((t) => t.day === day && t.exam === "MAIN")?.score ?? null, Advanced: trail.find((t) => t.day === day && t.exam === "ADVANCED")?.score ?? null }));
  const asked = new Map((await db.question.findMany({ where: { id: { in: [...new Set(mocks.flatMap((m) => m.responses.map((r) => r.questionId)))] } }, select: { id: true, type: true, approxTimeSec: true, difficulty: true, subject: { select: { slug: true } }, chapter: { select: { slug: true, name: true } } } })).map((q) => [q.id, q]));
  const ans: Ans[] = attempts.map((a) => ({ ok: a.isCorrect, sec: a.timeTakenSec, target: a.question.approxTimeSec, topic: a.question.topic?.name ?? a.question.chapter.name, topicSlug: a.question.topic?.slug ?? "", chapter: a.question.chapter.name, chapterSlug: a.question.chapter.slug, subject: a.question.subject.slug, level: a.question.level, difficulty: a.question.difficulty, at: a.createdAt.getTime() }));
  // a ranked test joins the breakdown once its answers are open; its score shows at once
  const inTests: MockAns[] = mocks.filter((m) => answersOpen(m.mockExam)).flatMap((m) => m.responses.flatMap((r) => { const q = asked.get(r.questionId); return q ? [{ marks: r.marks ?? 0, max: maxMarks(q.type, m.mockExam.pattern as MockPattern), ok: r.isCorrect, sec: r.timeSpentSec, target: q.approxTimeSec, chapter: q.chapter.name, chapterSlug: q.chapter.slug, subject: q.subject.slug, difficulty: q.difficulty }] : []; }));
  const tests = mocks.map((m) => ({ id: m.id, title: m.mockExam.title, at: m.submittedAt!, minutes: m.mockExam.durationMin, s: m.summary as unknown as ExamSummary })).filter((t) => t.s?.max);
  const pct = tests.map((t) => Math.round((t.s.score / t.s.max) * 100)), steady = steadiness(pct.slice(-8));
  const est = estimate(tests.filter((t) => t.s.max === 300).map((t) => ({ score: t.s.score, max: t.s.max })));
  const chapters = [...chapterScores(mastery).values()], pick = selection(inTests);
  const readiness = (s?: string) => { const l = chapters.filter((c) => !s || c.subject === s), w = l.reduce((a, c) => a + c.planWeight, 0); return w ? Math.round(l.reduce((a, c) => a + c.score * c.planWeight, 0) / w) : 0; };
  const coverage = Math.round((mastery.filter((t) => t.mastery.tries > 0).length / Math.max(1, mastery.length)) * 100);
  const acc = (l: Ans[]) => (l.length ? Math.round((l.filter((x) => x.ok).length / l.length) * 100) : 0);
  const perDay: Record<string, number> = {};
  for (const a of ans) { const d = istDay(new Date(a.at)); perDay[d] = (perDay[d] ?? 0) + 1; }
  const weeks = calendar(perDay, istDay()), revisionDays = new Set(revisions.map((r) => istDay(r.createdAt))).size;
  const now = Date.now();
  const trend = Array.from({ length: 8 }, (_, i) => { const end = now - (7 - i) * 7 * 86400_000, l = ans.filter((a) => a.at > end - 7 * 86400_000 && a.at <= end); return { week: i === 7 ? "Now" : `−${7 - i}w`, Accuracy: l.length ? acc(l) : null, Questions: l.length }; });
  const pace = paceAccuracy(ans), effect = revisionEffect(attempts.map((a) => ({ q: a.questionId, ok: a.isCorrect, at: a.createdAt.getTime() }))), deep = user.role === "ADMIN" || access.can("ANALYTICS_DEEP");
  const lost = marksLost(inTests), slow = accurateButSlow(ans.filter((a) => a.topicSlug)), sinks = timeSinks(ans.filter((a) => a.topicSlug)), skipped = oftenSkipped(inTests);

  return (
    <div>
      <PageHeader title="Rank Analytics" subtitle="Worked out from your saved answers and tests." actions={<Link href="/rankings" className="btn-ghost">Test rankings</Link>} />
      {!ans.length && !tests.length && <Card className="mb-6"><p className="text-sm">Answer a few questions in the <Link href="/gym" className="link">Question Gym</Link> and your charts will fill in.</p></Card>}
      <Panels label="Analytics" panels={[
        { key: "readiness", label: "Readiness", content: <div className="space-y-6" id="readiness">
          {deep ? <>
            <div className="grid gap-6 lg:grid-cols-2"><Card><ReadinessPanel r={ready.MAIN} /></Card><Card><ReadinessPanel r={ready.ADVANCED} /></Card></div>
            <Card><h2 className="h2">How your readiness has moved</h2><p className="muted mb-3 text-sm">One point for each day you visit. The score is the sum of the parts above. It does not predict marks, a percentile or a rank.</p>{scoreDays.length > 1 ? <LineSeries data={scoreDays} xKey="day" lines={[{ key: "Main", name: "JEE Main", color: "#b83a55" }, { key: "Advanced", name: "JEE Advanced", color: "#c07f1c" }]} yMax={100} height={220} /> : <None>The line starts on your second day here.</None>}</Card>
          </> : <Card><None>Readiness scores and their trend are part of premium access.</None></Card>}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="flex flex-col items-center text-center"><h2 className="h2 mb-3 self-start">Chapter average</h2><ProgressRing value={readiness()} size={150} stroke={12} sub="of 100" /><p className="muted mt-3 text-xs">Your chapter scores, where chapters with more weight count more. You have tried {coverage}% of topics.</p></Card>
            <Card><h2 className="h2 mb-2">By subject</h2><RadarMastery data={SUBJECTS.map((s) => ({ subject: SUBJECT_META[s].name, value: readiness(s) }))} /></Card>
            <Card><h2 className="h2 mb-2">Next full paper</h2>{est ? <><div className="font-display text-4xl font-bold">{est.low} to {est.high}</div><p className="text-sm">out of 300, most likely near {est.mid}</p><p className="muted mt-3 text-xs">From your last {est.papers} full papers here. About 4 times in 5, a similar paper would land in this range. It is not a prediction of your JEE score, percentile or rank.</p></> : <None>Finish three full 300-mark papers in the <Link href="/exams" className="link">Exam Simulator</Link> to see a score range. You have {tests.filter((t) => t.s.max === 300).length}.</None>}</Card>
          </div>
          <Card><h2 className="h2 mb-4">Topics at each level</h2><div className="grid grid-cols-3 gap-4 text-center sm:grid-cols-6">{LEVELS.map((l) => <div key={l.key} title={l.rule}><div className="font-display text-2xl font-bold">{mastery.filter((t) => t.mastery.level === l.key).length}</div><div className="mx-auto my-1 h-1 w-10 rounded-full" style={{ background: l.color }} /><div className="muted text-xs">{l.label}</div></div>)}</div></Card>
          <Card><h2 className="h2">Chapter heatmap</h2><p className="muted mb-4 text-sm">Each square is a chapter. Darker means a higher score, and an outline means not tried yet.</p>
            <div className="space-y-5">{SUBJECTS.map((s) => <div key={s}><h3 className="mb-2 text-sm font-semibold">{SUBJECT_META[s].name}</h3><ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-6">{chapters.filter((c) => c.subject === s).map((c) => <li key={c.slug}><Link href={`/chapter/${c.slug}`} className={cn("flex h-full min-h-16 flex-col justify-between rounded-lg border p-2 text-xs transition hover:scale-[1.03]", c.tried ? "border-transparent" : "border-dashed border-[var(--border)]")} style={c.tried ? { background: `color-mix(in srgb, ${SUBJECT_META[s].color} ${12 + Math.round(c.score * 0.45)}%, transparent)` } : undefined}><span>{c.name}</span><strong>{c.tried ? c.score : "–"}</strong></Link></li>)}</ul></div>)}</div></Card>
        </div> },
        { key: "marks", label: "Marks and time", content: <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <List title="Where you lose most marks" hint="In your tests, by chapter" none="Take a test to see this." rows={lost.map((x) => ({ key: x.slug, href: `/chapter/${x.slug}`, name: x.chapter, value: `${x.lost} marks${x.negative ? `, ${x.negative} by negative marking` : ""}` }))} />
            <List title="Right, but slow" hint="Mostly correct, but over 1.3 times the usual time" none="No slow topics found yet." rows={slow.map((x) => ({ key: x.slug, href: `/gym/${x.slug}`, name: x.topic, value: `${x.pace}× time` }))} />
            <List title="Time spent on wrong answers" hint="Minutes that earned nothing" none="Nothing stands out yet." rows={sinks.map((x) => ({ key: x.slug, href: `/path/${x.slug}`, name: x.topic, value: `${x.minutes} min` }))} />
            <List title="Often left blank" hint="Skipped at least twice and 40% of the time in tests" none="No chapter is skipped often." rows={skipped.map((x) => ({ key: x.slug, href: `/chapter/${x.slug}`, name: x.chapter, value: `${x.skipped} of ${x.total}` }))} />
            <List title="Mistakes that repeat" hint="Wrong more than once, or marked as a concept problem" none="No repeated mistakes." rows={repeated.map((m) => ({ key: m.question.id, href: m.question.topic ? `/path/${m.question.topic.slug}` : "/mistakes", name: m.question.topic?.name ?? "Question", value: `${m.occurrences}×` }))} />
            <Card><h3 className="font-semibold">Choosing what to attempt</h3><p className="muted mb-3 text-xs">Across your tests</p>{inTests.length ? <dl className="space-y-2 text-sm">{([["Marks lost to negative marking", pick.negative], ["Wrong answers given in a hurry", `${pick.rushedWrong} of ${pick.wrong}`], ["Easy questions left blank", pick.easySkipped], ["Attempted", `${pick.tried} of ${pick.tried + pick.skipped}`]] as const).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt>{k}</dt><dd className="font-semibold">{v}</dd></div>)}</dl> : <None>Take a test to see this.</None>}</Card>
          </div>
          <Card><h2 className="h2">Speed and accuracy</h2><p className="muted mb-3 text-sm">How often you are right at each pace, against the usual time for the question.</p>{pace.some((p) => p.n) ? <><BarSeries data={pace} xKey="pace" bars={[{ key: "accuracy", name: "Accuracy %", color: "#b83a55" }]} yMax={100} /><p className="muted text-xs">{pace.map((p) => `${p.pace}: ${p.n}`).join(", ")} answers</p></> : <None>Answer some questions to see this.</None>}</Card>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card><h2 className="h2 mb-2">Accuracy by level</h2><BarSeries data={byDifficulty(ans)} xKey="level" bars={[{ key: "accuracy", name: "Accuracy %", color: "#c07f1c" }]} yMax={100} /><p className="muted text-xs">{byDifficulty(ans).map((d) => `${d.level}: ${d.n}`).join(", ")} answers</p></Card>
            <Card><h2 className="h2 mb-2">Accuracy by subject</h2><ColoredBars data={SUBJECTS.map((s) => ({ name: SUBJECT_META[s].name, value: acc(ans.filter((a) => a.subject === s)), color: SUBJECT_META[s].color }))} /><div className="mt-2 space-y-1 text-xs">{SUBJECTS.map((s) => { const l = ans.filter((a) => a.subject === s); return <div key={s} className="flex justify-between"><span>{SUBJECT_META[s].name}</span><span className="muted">{l.length} answers, {l.length ? fmtDuration(l.reduce((a, x) => a + x.sec, 0) / l.length) : "–"} each</span></div>; })}</div></Card>
          </div></div> },
        { key: "tests", label: "Tests", content: tests.length ? <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Tests taken" value={tests.length} /><Stat label="Latest" value={`${pct[pct.length - 1]}%`} hint="of marks" /><Stat label="Best" value={`${Math.max(...pct)}%`} hint="of marks" /><Stat label="Steadiness" value={steady ? `±${steady.spread}` : "–"} hint={steady ? `points around ${steady.mean}%, ${steady.word}` : "after two tests"} /></div>
          <Card><h2 className="h2 mb-2">Share of marks in each test</h2><LineSeries data={tests.map((t, i) => ({ test: `#${i + 1}`, Total: pct[i], ...Object.fromEntries(SUBJECTS.filter((s) => t.s.perSubject[s]?.max).map((s) => [SUBJECT_META[s].name, Math.round((t.s.perSubject[s].score / t.s.perSubject[s].max) * 100)])) }))} xKey="test" lines={[{ key: "Total", color: "#c07f1c" }, ...SUBJECTS.map((s) => ({ key: SUBJECT_META[s].name, color: SUBJECT_META[s].color }))]} yMax={100} unit="%" /></Card>
          <Card><h2 className="h2 mb-3">Compare tests</h2><div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr className="muted border-b border-[var(--border)] text-left text-xs"><th className="py-2">Test</th><th>Date</th><th>Score</th><th>Accuracy</th><th>Attempted</th><th>Lost to negatives</th><th>Time used</th></tr></thead><tbody>{[...tests].reverse().slice(0, 25).map((t) => { const m = mocks.find((x) => x.id === t.id)!; return <tr key={t.id} className="border-b border-[var(--border)] last:border-0"><td className="py-2"><Link href={`/exams/${t.id}/result`} className="link">{t.title}</Link></td><td>{fmtDate(t.at)}</td><td className="font-semibold">{t.s.score} / {t.s.max}</td><td>{t.s.accuracy}%</td><td>{t.s.correct + t.s.incorrect} of {t.s.correct + t.s.incorrect + t.s.unattempted}</td><td>{m.responses.reduce((a, r) => a + Math.max(0, -(r.marks ?? 0)), 0)}</td><td>{fmtDuration(t.s.timeSec)}</td></tr>; })}</tbody></table></div></Card>
        </div> : <Card><None>No tests submitted yet. <Link href="/exams" className="link">Take one</Link>.</None></Card> },
        { key: "habits", label: "Habits", content: <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Answers given" value={ans.length} /><Stat label="Accuracy" value={ans.length ? `${acc(ans)}%` : "–"} /><Stat label="Days with revision" value={`${revisionDays} of 28`} /><Stat label="Formulas remembered" value={totals[1]} hint={`of ${totals[0]}, for a week or more`} /></div>
          <Card><h2 className="h2">Is revision working?</h2><p className="muted mb-3 text-sm">Questions you first got wrong, then tried again at least a day later.</p>{effect.retried ? <ProgressBar value={Math.round((effect.fixed / effect.retried) * 100)} label={`${effect.fixed} of ${effect.retried} came right on the next try. ${effect.wrong - effect.retried} not tried again yet.`} color="bg-emerald-500" /> : <None>{effect.wrong ? <>You have {effect.wrong} to try again. Start in the <Link href="/mistakes" className="link">Mistake Notebook</Link>.</> : "Nothing to try again yet."}</None>}</Card>
          <Card><h2 className="h2 mb-3">Questions answered, last 12 weeks</h2><div className="overflow-x-auto"><div className="flex w-fit gap-1" role="img" aria-label={`${Object.keys(perDay).length} days with practice recorded`}>{weeks.map((w, i) => <div key={i} className="grid gap-1">{w.map((d, j) => <span key={j} title={d ? `${fmtDate(d.day)}: ${d.n}` : undefined} className={cn("h-5 w-5 rounded sm:h-6 sm:w-6", !d ? "opacity-0" : d.n === 0 ? "bg-[var(--surface-2)]" : "bg-electric-500")} style={d?.n ? { opacity: Math.min(1, 0.3 + d.n / 40) } : undefined} />)}</div>)}</div></div></Card>
          <div className="grid gap-6 lg:grid-cols-2"><Card><h2 className="h2 mb-2">Weekly accuracy</h2><LineSeries data={trend} xKey="week" lines={[{ key: "Accuracy", color: "#c07f1c" }]} yMax={100} unit="%" /></Card><Card><h2 className="h2 mb-2">Questions per week</h2><BarSeries data={trend} xKey="week" bars={[{ key: "Questions", color: "#b83a55" }]} /></Card></div>
        </div> },
        { key: "chapters", label: "Chapters", content: <Card><h2 className="h2 mb-3">Chapter completion</h2><div className="overflow-x-auto"><table className="w-full min-w-[680px] text-sm"><thead><tr className="muted border-b border-[var(--border)] text-left text-xs"><th className="py-2">Chapter</th><th>Notes finished</th><th>Topics tried</th><th>Revised</th><th>Answers</th><th className="w-44">Score</th></tr></thead><tbody>{chapters.filter((c) => c.tried || c.topics.some((t) => t.notesDone)).sort((a, b) => b.score - a.score).map((c) => <tr key={c.slug} className="border-b border-[var(--border)] last:border-0"><td className="py-2"><span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: SUBJECT_META[c.subject].color }} /><Link href={`/chapter/${c.slug}`} className="hover:underline">{c.name}</Link></td><td>{c.topics.filter((t) => t.notesDone).length} of {c.topics.length}</td><td>{c.topics.filter((t) => t.mastery.tries).length} of {c.topics.length}</td><td>{c.topics.filter((t) => t.revisedCount).length}</td><td>{c.tried}</td><td><ProgressBar value={c.score} label=" " /></td></tr>)}</tbody></table>{!chapters.some((c) => c.tried || c.topics.some((t) => t.notesDone)) && <p className="muted py-6 text-center text-sm">Chapters appear here once you study or practise them.</p>}</div></Card> },
      ]} />
    </div>
  );
}
