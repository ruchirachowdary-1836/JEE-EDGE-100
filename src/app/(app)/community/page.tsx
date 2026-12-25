import Link from "next/link";
import { ShieldCheck, Trophy, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { inTest } from "@/lib/community";
import { RULES } from "@/lib/community-rules";
import { mayOpen } from "@/lib/questions";
import { Card, Empty, PageHeader, Tabs } from "@/components/ui";
import { SUBJECT_META, cn } from "@/lib/utils";
import { GroupForms, NewThread } from "./actions";
import { chapterChoices, InTest, ThreadList } from "./ThreadList";

export const metadata = { title: "Community" };
type Search = { view?: string; subject?: string; chapter?: string; kind?: string; q?: string; page?: string; question?: string; as?: string };

export default async function CommunityPage({ searchParams: s }: { searchParams: Search }) {
  const user = await requireUser();
  if (await inTest(user.id)) return <InTest />;
  const view = s.view === "groups" ? "groups" : "boards", page = Math.max(1, Math.min(500, Number(s.page) || 1));
  const chapters = await chapterChoices();
  const link = (over: Partial<Search>) => { const p = new URLSearchParams(); for (const [k, v] of Object.entries({ subject: s.subject, chapter: s.chapter, kind: s.kind, q: s.q, ...over })) if (v) p.set(k, v); return `/community${p.size ? `?${p}` : ""}`; };
  const groups = view === "groups" ? await db.groupMember.findMany({ where: { userId: user.id }, include: { group: { include: { _count: { select: { members: true, threads: true } } } } }, orderBy: { joinedAt: "desc" } }) : [];
  const question = s.question && (await mayOpen(user.id, s.question)) ? await db.question.findFirst({ where: { id: s.question, publishStatus: "PUBLISHED" }, select: { id: true, chapter: { select: { name: true } } } }) : null;
  const kinds = [["", "All"], ["DOUBT", "Doubts"], ["SOLUTION", "Solutions"], ["DISCUSSION", "Discussions"]];
  return (
    <div>
      <PageHeader title="Community" subtitle="Ask doubts, explain ideas and study together." actions={<Link href="/challenges" className="btn-ghost"><Trophy size={16} /> Weekly challenge</Link>} />
      <Tabs active={view} tabs={[{ key: "boards", label: "Boards", href: "/community" }, { key: "groups", label: "Study groups", href: "/community?view=groups" }]} />
      {view === "groups" ? (
        <div className="space-y-5">
          <GroupForms />
          {groups.length === 0 ? <Empty title="You are not in a group yet">Start one and share its code with friends, or join with a code.</Empty> : <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{groups.map(({ group: g }) => <Link key={g.id} href={`/community/groups/${g.id}`} className="card card-lift block p-5"><Users size={20} className="text-electric-500" /><span className="mt-2 block break-words font-display font-semibold">{g.name}</span><span className="muted text-xs">{g._count.members} {g._count.members === 1 ? "member" : "members"} · {g._count.threads} {g._count.threads === 1 ? "discussion" : "discussions"}</span></Link>)}</div>}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="min-w-0 space-y-4">
            {question && <p className="text-sm">About a question in <strong>{question.chapter.name}</strong>. <Link className="link" href={`/q/${question.id}`}>See the question</Link></p>}
            <NewThread chapters={chapters} questionId={question?.id} kind={s.as === "solution" ? "SOLUTION" : "DOUBT"} chapter={s.chapter} />
            <div className="flex flex-wrap gap-2">{[["", "All subjects"], ...Object.entries(SUBJECT_META).map(([k, m]) => [k, m.name])].map(([k, n]) => <Link key={k} href={link({ subject: k, chapter: "", page: "" })} aria-current={(s.subject ?? "") === k ? "true" : undefined} className={cn("btn-ghost !py-1.5 text-sm", (s.subject ?? "") === k && "!border-electric-500 !text-electric-500")}>{n}</Link>)}</div>
            <form className="flex flex-wrap gap-2" action="/community">
              {s.subject && <input type="hidden" name="subject" value={s.subject} />}
              <input className="input !w-auto min-w-0 flex-1" name="q" defaultValue={s.q} placeholder="Search titles" aria-label="Search titles" maxLength={80} />
              <select className="input !w-auto max-w-full" name="chapter" defaultValue={s.chapter ?? ""} aria-label="Chapter"><option value="">Every chapter</option>{chapters.map((x) => <optgroup key={x.subject} label={x.subject}>{x.chapters.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</optgroup>)}</select>
              <select className="input !w-auto" name="kind" defaultValue={s.kind ?? ""} aria-label="Type">{kinds.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
              <button className="btn-ghost">Show</button>
            </form>
            <ThreadList user={user} page={page} href={(p) => link({ page: String(p) })} empty="Be the first to ask something." where={{ groupId: null, ...(s.subject ? { subject: s.subject } : {}), ...(s.chapter ? { chapterSlug: s.chapter } : {}), ...(["DOUBT", "SOLUTION", "DISCUSSION"].includes(s.kind ?? "") ? { kind: s.kind as "DOUBT" } : {}), ...(s.q?.trim() ? { title: { contains: s.q.trim().slice(0, 80), mode: "insensitive" as const } } : {}) }} />
          </div>
          <Card className="h-fit"><h2 className="h2 mb-2 flex items-center gap-2"><ShieldCheck size={18} className="text-emerald-500" /> House rules</h2><ul className="list-disc space-y-2 pl-5 text-sm">{RULES.map((r) => <li key={r}>{r}</li>)}</ul><p className="muted mt-3 text-xs">Others see your first name and initial. You can hide it in <Link className="link" href="/settings">settings</Link>.</p></Card>
        </div>
      )}
    </div>
  );
}
