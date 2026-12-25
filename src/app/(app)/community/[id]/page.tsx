import Link from "next/link";
import { notFound } from "next/navigation";
import { BadgeCheck, EyeOff } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { AUTHOR, authorName, inTest, KIND_LABEL, visibleTo } from "@/lib/community";
import { Rich } from "@/components/Rich";
import { Card, SubjectChip } from "@/components/ui";
import { cn, fmtDate } from "@/lib/utils";
import { PostActions, ReplyForm } from "../actions";
import { ModButtons } from "../ModButtons";
import { InTest } from "../ThreadList";

export const metadata = { title: "Discussion" };

export default async function ThreadPage({ params }: { params: { id: string } }) {
  const user = await requireUser(), admin = user.role === "ADMIN";
  if (await inTest(user.id)) return <InTest />;
  const t = await db.thread.findFirst({ where: { id: params.id, ...visibleTo(user) }, include: { user: AUTHOR, group: { select: { id: true, name: true } }, replies: { where: admin ? {} : { hidden: false }, include: { user: AUTHOR, votes: { select: { userId: true } } }, orderBy: { createdAt: "asc" }, take: 500 } } });
  if (!t) notFound();
  const chapter = t.chapterSlug ? await db.chapter.findUnique({ where: { slug: t.chapterSlug }, select: { slug: true, name: true } }) : null;
  const replies = [...t.replies].sort((a, b) => Number(b.verified) - Number(a.verified) || b.votes.length - a.votes.length || +a.createdAt - +b.createdAt);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link className="link text-sm" href={t.group ? `/community/groups/${t.group.id}` : "/community"}>{t.group ? t.group.name : "Community"}</Link>
      <Card>
        <div className="flex flex-wrap items-center gap-2 text-xs"><span className="chip bg-[var(--surface-2)]">{KIND_LABEL[t.kind]}</span>{t.subject && <SubjectChip slug={t.subject} />}{chapter && <Link className="link" href={`/chapter/${chapter.slug}`}>{chapter.name}</Link>}{t.hidden && <span className="chip bg-rose-500/10 text-rose-500"><EyeOff size={12} /> Hidden</span>}</div>
        <h1 className="h1 mt-2 break-words !text-2xl">{t.title}</h1>
        <p className="muted mt-1 text-xs">{authorName(t.user)} · {fmtDate(t.createdAt)}</p>
        <Rich className="mt-4 break-words" text={t.body} />
        {t.questionId && <p className="mt-4"><Link className="btn-ghost" href={`/q/${t.questionId}`}>Open the question</Link></p>}
        <PostActions threadId={t.id} mine={t.userId === user.id} canDelete={!t.replies.some((r) => r.userId !== user.id)} />
        {admin && <ModButtons type="thread" id={t.id} hidden={t.hidden} locked={t.locked} pinned={t.pinned} />}
      </Card>
      <h2 className="h2">{replies.length} {replies.length === 1 ? "reply" : "replies"}</h2>
      {replies.map((r) => (
        <Card key={r.id} className={cn(r.verified && "!border-emerald-500/60", r.hidden && "opacity-60")}>
          <p className="muted flex flex-wrap items-center gap-2 text-xs"><strong className="text-[var(--text)]">{authorName(r.user)}</strong>{fmtDate(r.createdAt)}{r.verified && <span className="chip bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"><BadgeCheck size={12} /> Checked by the team</span>}{r.hidden && <span className="chip bg-rose-500/10 text-rose-500"><EyeOff size={12} /> Hidden</span>}</p>
          <Rich className="mt-2 break-words" text={r.body} />
          <PostActions replyId={r.id} mine={r.userId === user.id} canDelete votes={r.votes.length} voted={r.votes.some((v) => v.userId === user.id)} />
          {admin && <ModButtons type="reply" id={r.id} hidden={r.hidden} verified={r.verified} />}
        </Card>
      ))}
      {t.locked && !admin ? <Card className="muted text-sm">This discussion is closed to new replies.</Card> : <ReplyForm threadId={t.id} />}
    </div>
  );
}
