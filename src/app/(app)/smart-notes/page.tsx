import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiState } from "@/lib/ai";
import { DOC_KINDS, type DocKind } from "@/lib/smart-notes";
import { Card, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import { Maker } from "./Maker";

export const metadata = { title: "Smart Notes" };

export default async function SmartNotes() {
  const user = await requireUser();
  const [ai, docs, topics] = await Promise.all([
    aiState(user.id),
    db.studyDoc.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { id: true, title: true, kind: true, madeBy: true, createdAt: true } }),
    db.topic.findMany({ where: { note: { publishStatus: "PUBLISHED" } }, orderBy: [{ chapter: { subject: { order: "asc" } } }, { chapter: { order: "asc" } }, { order: "asc" }], select: { slug: true, name: true, chapter: { select: { name: true } } } }),
  ]);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div><PageHeader title="Smart Notes" subtitle="Turn your own notes, or a topic from this site, into something quicker to revise." /><Maker ai={ai} topics={topics.map((t) => ({ slug: t.slug, name: t.name, chapter: t.chapter.name }))} /></div>
      <Card className="self-start"><h2 className="h2 mb-3">Saved</h2>{docs.length ? <ul className="divide-y divide-[var(--border)] text-sm">{docs.map((d) => <li key={d.id}><Link href={`/smart-notes/${d.id}`} className="block py-2.5 hover:underline"><span className="block font-semibold">{d.title}</span><span className="muted text-xs">{DOC_KINDS[d.kind as DocKind]}, {fmtDate(d.createdAt)}{d.madeBy === "AI" && ", by AI"}</span></Link></li>)}</ul> : <p className="muted text-sm">What you make is kept here.</p>}</Card>
    </div>
  );
}
