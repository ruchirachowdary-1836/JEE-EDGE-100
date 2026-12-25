import Link from "next/link";
import { BadgeCheck, Lock, MessageSquare, Pin } from "lucide-react";
import { db } from "@/lib/db";
import { AUTHOR, authorName, KIND_LABEL, visibleTo } from "@/lib/community";
import type { SessionUser } from "@/lib/auth";
import type { Prisma } from "@prisma/client";
import { Empty, SubjectChip } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export const PAGE = 20;

export async function ThreadList({ user, where, page, href, empty }: { user: SessionUser; where: Prisma.ThreadWhereInput; page: number; href: (page: number) => string; empty: string }) {
  const rows = await db.thread.findMany({ where: { AND: [visibleTo(user), { hidden: false }, where] }, include: { user: AUTHOR, _count: { select: { replies: { where: { hidden: false } } } }, replies: { where: { verified: true, hidden: false }, take: 1, select: { id: true } } }, orderBy: [{ pinned: "desc" }, { activeAt: "desc" }], skip: (page - 1) * PAGE, take: PAGE + 1 });
  if (!rows.length) return <Empty title="Nothing here yet">{empty}</Empty>;
  return (
    <>
      <ul className="stagger space-y-3">
        {rows.slice(0, PAGE).map((t) => (
          <li key={t.id}><Link href={`/community/${t.id}`} className="card card-lift block p-4 sm:p-5">
            <span className="flex flex-wrap items-center gap-2 text-xs">{t.pinned && <span className="chip bg-electric-500/10 text-electric-600 dark:text-electric-300"><Pin size={12} /> Pinned</span>}<span className="chip bg-[var(--surface-2)]">{KIND_LABEL[t.kind]}</span>{t.subject && <SubjectChip slug={t.subject} />}{t.replies.length > 0 && <span className="chip bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"><BadgeCheck size={12} /> Checked answer</span>}{t.locked && <Lock size={12} aria-label="Closed" />}</span>
            <span className="mt-2 block break-words font-display font-semibold">{t.title}</span>
            <span className="muted mt-1 flex flex-wrap gap-x-3 text-xs"><span>{authorName(t.user)}</span><span>{fmtDate(t.activeAt)}</span><span className="inline-flex items-center gap-1"><MessageSquare size={12} /> {t._count.replies} {t._count.replies === 1 ? "reply" : "replies"}</span></span>
          </Link></li>
        ))}
      </ul>
      {(page > 1 || rows.length > PAGE) && <nav aria-label="Pages" className="mt-5 flex justify-between">{page > 1 ? <Link className="btn-ghost" href={href(page - 1)}>Newer</Link> : <span />}{rows.length > PAGE && <Link className="btn-ghost" href={href(page + 1)}>Older</Link>}</nav>}
    </>
  );
}

export async function chapterChoices() {
  const s = await db.subject.findMany({ orderBy: { order: "asc" }, select: { name: true, chapters: { orderBy: { order: "asc" }, select: { slug: true, name: true } } } });
  return s.map((x) => ({ subject: x.name, chapters: x.chapters }));
}

export function InTest() {
  return <Empty title="The community is closed during a test" action={<Link href="/exams" className="btn-primary">Go to your test</Link>}>It opens again as soon as you submit.</Empty>;
}
