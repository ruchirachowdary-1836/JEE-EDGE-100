import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, Empty, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import { ModButtons } from "../../community/ModButtons";

export const metadata = { title: "Admin · Moderation" };

export default async function ModerationPage() {
  await requireUser("ADMIN");
  const who = { select: { id: true, name: true } } as const;
  const [reports, latest] = await Promise.all([
    db.report.findMany({ where: { handledAt: null }, include: { user: who, thread: { include: { user: who } }, reply: { include: { user: who } } }, orderBy: { createdAt: "asc" }, take: 300 }),
    db.reply.findMany({ include: { user: who, thread: { select: { id: true, title: true } } }, orderBy: { createdAt: "desc" }, take: 15 }),
  ]);
  const posts = new Map<string, typeof reports>();
  for (const r of reports) { const k = r.threadId ?? r.replyId!; posts.set(k, [...(posts.get(k) ?? []), r]); }
  return (
    <div className="space-y-8">
      <PageHeader title="Moderation" subtitle="Posts that students reported. A post with 3 open reports is hidden until you decide." />
      {posts.size === 0 ? <Empty title="No open reports" /> : <div className="space-y-4">{[...posts].map(([id, rs]) => { const p = rs[0].thread ?? rs[0].reply!, type = rs[0].thread ? "thread" as const : "reply" as const, threadId = rs[0].threadId ?? rs[0].reply!.threadId; return (
        <Card key={id}>
          <p className="muted text-xs">{type === "thread" ? "Discussion" : "Reply"} by <Link className="link" href={`/admin/students/app/${p.user.id}`}>{p.user.name}</Link> · {fmtDate(p.createdAt)}{p.hidden && " · hidden now"} · <Link className="link" href={`/community/${threadId}`}>open</Link></p>
          {rs[0].thread && <p className="mt-2 font-semibold">{rs[0].thread.title}</p>}<p className="mt-1 whitespace-pre-wrap break-words text-sm">{p.body.slice(0, 1500)}</p>
          <ul className="mt-3 space-y-1 rounded-xl bg-[var(--surface-2)] p-3 text-sm">{rs.map((r) => <li key={r.id}><strong>{r.user.name}:</strong> {r.reason}</li>)}</ul>
          <ModButtons type={type} id={id} hidden={p.hidden} reported />
        </Card>); })}</div>}
      <section><h2 className="h2 mb-3">Latest replies</h2>{latest.length === 0 ? <p className="muted text-sm">No replies yet.</p> : <ul className="card divide-y divide-[var(--border)]">{latest.map((r) => <li key={r.id} className="p-4 text-sm"><Link className="link font-semibold" href={`/community/${r.thread.id}`}>{r.thread.title}</Link><p className="muted text-xs">{r.user.name} · {fmtDate(r.createdAt)}{r.hidden && " · hidden"}{r.verified && " · checked"}</p><p className="mt-1 line-clamp-2 break-words">{r.body}</p></li>)}</ul>}</section>
    </div>
  );
}
