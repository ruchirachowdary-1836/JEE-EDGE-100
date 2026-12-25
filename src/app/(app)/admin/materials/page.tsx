import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MATERIAL } from "@/lib/materials";
import { PageHeader } from "@/components/ui";
import { chapterOptions } from "../chapters";
import { MaterialManager } from "./MaterialManager";

export const metadata = { title: "Admin · Study materials" };

export default async function AdminMaterials() {
  await requireUser("ADMIN");
  const [rows, chapters] = await Promise.all([
    db.studyMaterial.findMany({ orderBy: { createdAt: "desc" }, select: { ...MATERIAL, chapter: { select: { name: true } }, topic: { select: { name: true } } } }),
    chapterOptions(),
  ]);
  return (
    <div>
      <PageHeader title="Study materials" subtitle="Published items appear on the student's Study Materials page and on the topics they belong to." />
      <MaterialManager chapters={chapters} rows={rows.map((r) => ({ id: r.id, title: r.title, description: r.description, kind: r.kind, url: r.url, mime: r.mime, size: r.size, published: r.publishStatus === "PUBLISHED", where: [r.chapter.name, r.topic?.name].filter(Boolean).join(" · ") }))} />
    </div>
  );
}
