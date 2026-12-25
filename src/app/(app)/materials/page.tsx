import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MATERIAL } from "@/lib/materials";
import { MaterialList } from "@/components/MaterialList";
import { Card, Empty, PageHeader, SubjectChip } from "@/components/ui";

export const metadata = { title: "Study Materials" };

export default async function MaterialsPage() {
  await requireUser();
  const chapters = await db.chapter.findMany({
    where: { publishStatus: "PUBLISHED", materials: { some: { publishStatus: "PUBLISHED" } } }, orderBy: [{ subject: { order: "asc" } }, { order: "asc" }],
    select: { id: true, slug: true, name: true, subject: { select: { slug: true } }, materials: { where: { publishStatus: "PUBLISHED" }, select: MATERIAL, orderBy: { createdAt: "desc" } } },
  });
  return (
    <div>
      <PageHeader title="Study Materials" subtitle="Sheets, scans and links added by your teachers, chapter by chapter." />
      {chapters.length === 0 ? <Empty title="No materials yet" action={<Link href="/syllabus" className="btn-primary">Open the syllabus</Link>}>Uploaded PDFs, images and links will appear here. The notes for every topic are in the syllabus.</Empty> : (
        <div className="grid gap-4 lg:grid-cols-2">{chapters.map((c) => <Card key={c.id}><div className="mb-3 flex items-center justify-between gap-2"><h2 className="font-display font-semibold"><Link href={`/chapter/${c.slug}`} className="hover:underline">{c.name}</Link></h2><SubjectChip slug={c.subject.slug} /></div><MaterialList items={c.materials} /></Card>)}</div>
      )}
    </div>
  );
}
