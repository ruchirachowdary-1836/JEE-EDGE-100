import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/config";
import { SAMPLE_PREFIX } from "@/lib/sample";
import { Card, PageHeader, Stat } from "@/components/ui";
import { BarSeries } from "@/components/charts";

export const metadata = { title: "Admin · Platform use" };

export default async function UsagePage() {
  await requireUser("ADMIN");
  const since = new Date(Date.now() - 30 * 86400_000), day0 = since.toISOString().slice(0, 10), like = `${SAMPLE_PREFIX}%`;
  const real = { user: { role: "STUDENT" as const, NOT: { id: { startsWith: SAMPLE_PREFIX } } } }, recent = { createdAt: { gte: since } };
  const [daily, kinds, ai, aiKinds, hits, mocks, paths, arena, docs, threads, replies, snaps, weeks, { ai: aiSet }] = await Promise.all([
    db.$queryRaw<{ day: string; students: number }[]>`SELECT to_char(d, 'DD Mon') AS day, COUNT(DISTINCT e."userId")::int AS students FROM generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - 29, (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day') d LEFT JOIN ("StudyEvent" e JOIN "User" u ON u.id = e."userId" AND u.role = 'STUDENT' AND u.id NOT LIKE ${like}) ON (e."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')::date = d::date GROUP BY d ORDER BY d`,
    db.studyEvent.groupBy({ by: ["kind"], where: { ...real, ...recent }, _count: true, orderBy: { _count: { kind: "desc" } } }),
    db.aiUsage.aggregate({ where: { day: { gte: day0 } }, _sum: { requests: true, inputTokens: true, outputTokens: true } }),
    db.aiCache.groupBy({ by: ["kind"], _count: true, _sum: { hits: true } }),
    db.aiCache.aggregate({ _sum: { hits: true } }),
    db.mockAttempt.count({ where: { ...real, startedAt: { gte: since }, status: "SUBMITTED" } }),
    db.attempt.count({ where: { ...real, ...recent } }),
    db.arenaRun.count({ where: { ...real, startedAt: { gte: since } } }),
    db.studyDoc.count({ where: { ...real, ...recent } }),
    db.thread.count({ where: { ...real, ...recent } }),
    db.reply.count({ where: { ...real, ...recent } }),
    db.proctorSnapshot.count(),
    // of the students who joined 8 to 30 days ago, how many studied again a week or more after joining
    db.$queryRaw<{ joined: number; back: number }[]>`SELECT COUNT(*)::int AS joined, COUNT(*) FILTER (WHERE EXISTS (SELECT 1 FROM "StudyEvent" e WHERE e."userId" = u.id AND e."createdAt" >= u."createdAt" + interval '7 days'))::int AS back FROM "User" u WHERE u.role = 'STUDENT' AND u.id NOT LIKE ${like} AND u."createdAt" BETWEEN now() - interval '30 days' AND now() - interval '8 days'`,
    getSettings(),
  ]);
  const NAME: Record<string, string> = { NOTES: "Notes", GYM: "Question practice", PYQ: "Past questions", MOCK: "Mock tests", REVISION: "Revision", FOCUS: "Focus sessions", STUDIO: "Interactive lessons" };
  const AI: Record<string, string> = { doubt: "Doubt solver", mistake: "Mistake check", "admin-draft": "Question drafts", "admin-check": "Question checks", notes: "Smart notes" };
  const list = (rows: [string, number][]) => <ul className="space-y-2 text-sm">{rows.map(([k, n]) => <li key={k} className="flex justify-between gap-3"><span className="muted">{k}</span><strong>{n.toLocaleString("en-IN")}</strong></li>)}</ul>;
  return (
    <div className="space-y-6">
      <PageHeader title="Platform use" subtitle="The last 30 days. Sample students and administrators are not counted, except in the AI figures." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Questions answered" value={paths.toLocaleString("en-IN")} /><Stat label="Tests finished" value={mocks} /><Stat label="Came back after a week" value={weeks[0].joined ? `${weeks[0].back} of ${weeks[0].joined}` : "–"} hint="Students who joined 8 to 30 days ago" /><Stat label="AI requests" value={(ai._sum.requests ?? 0).toLocaleString("en-IN")} hint={aiSet.enabled ? `Up to ${aiSet.dailyLimit} a day each` : "Switched off"} /></div>
      <Card><h2 className="h2 mb-3">Students studying each day</h2>{daily.some((d) => d.students) ? <BarSeries data={daily} xKey="day" bars={[{ key: "students", name: "Students", color: "#b83a55" }]} /> : <p className="muted py-12 text-center text-sm">No activity yet.</p>}</Card>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card><h2 className="h2 mb-3">What they open</h2>{kinds.length ? list(kinds.map((k) => [NAME[k.kind] ?? k.kind, k._count])) : <p className="muted text-sm">Nothing yet.</p>}</Card>
        <Card><h2 className="h2 mb-3">Other activity</h2>{list([["Formula Arena games", arena], ["Smart notes made", docs], ["Discussions started", threads], ["Replies posted", replies], ["Exam photos stored now", snaps]])}</Card>
        <Card><h2 className="h2 mb-3">AI</h2>{list([["Tokens read", ai._sum.inputTokens ?? 0], ["Tokens written", ai._sum.outputTokens ?? 0], ["Answers served from saved copies", hits._sum.hits ?? 0], ...aiKinds.map((k): [string, number] => [`Saved answers: ${AI[k.kind] ?? k.kind}`, k._count])])}</Card>
      </div>
    </div>
  );
}
