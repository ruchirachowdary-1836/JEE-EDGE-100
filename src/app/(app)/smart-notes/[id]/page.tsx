import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { search } from "@/lib/search";
import { DOC_KINDS, type DocKind } from "@/lib/smart-notes";
import { Card, PageHeader } from "@/components/ui";
import { DocView } from "./DocView";

export const metadata = { title: "Smart Notes" };

export default async function Doc({ params }: { params: { id: string } }) {
  const user = await requireUser();
  const doc = await db.studyDoc.findFirst({ where: { id: params.id, userId: user.id } });
  if (!doc) notFound();
  const near = await search(`${doc.title} ${doc.title} ${doc.body.slice(0, 1500)}`);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader eyebrow={DOC_KINDS[doc.kind as DocKind]} title={doc.title} subtitle={doc.madeBy === "AI" ? "Written by AI from your notes. Check it before you learn from it, and edit anything that is wrong." : undefined} actions={<Link href="/smart-notes" className="btn-ghost no-print">All smart notes</Link>} />
      <DocView id={doc.id} title={doc.title} kind={doc.kind as DocKind} body={doc.body} />
      {(near.notes.length > 0 || near.questions.length > 0) && <div className="no-print grid gap-4 md:grid-cols-2">
        <Card><h2 className="h2 mb-3">Check it against</h2><ul className="space-y-2 text-sm">{near.notes.map((n) => <li key={n.id}><Link className="link" href={n.href}>{n.title}</Link></li>)}</ul></Card>
        <Card><h2 className="h2 mb-3">Practise it</h2><ul className="space-y-2 text-sm">{near.questions.map((n) => <li key={n.id}><Link className="link" href={n.href}>{n.title}</Link></li>)}</ul></Card>
      </div>}
    </div>
  );
}
