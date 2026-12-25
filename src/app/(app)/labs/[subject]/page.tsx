import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { LABS } from "@/lib/labs";
import { LabBench } from "./LabBench";

export const generateMetadata = ({ params }: { params: { subject: string } }) => ({ title: LABS[params.subject]?.title ?? "Lab" });

export default async function LabPage({ params, searchParams }: { params: { subject: string }; searchParams: { open?: string } }) {
  await requireUser();
  const lab = Object.hasOwn(LABS, params.subject) ? LABS[params.subject] : null;
  if (!lab) notFound();
  const rows = await db.animation.findMany({ where: { publishStatus: "PUBLISHED", subject: { slug: params.subject } }, select: { key: true, title: true, intro: true, steps: true, mathExplanation: true, jeeApplication: true, topic: { select: { slug: true } } }, orderBy: { title: "asc" } });
  const known = new Set(lab.areas.flatMap((a) => a.keys));
  const areas = [...lab.areas, { name: "More", keys: rows.filter((r) => !known.has(r.key)).map((r) => r.key) }];
  const byKey = new Map(rows.map((r) => [r.key, { key: r.key, title: r.title, intro: r.intro, steps: r.steps as { title: string; body: string }[], math: r.mathExplanation, jee: r.jeeApplication, topic: r.topic?.slug ?? null }]));
  return (
    <div>
      <PageHeader title={lab.title} subtitle={lab.about} actions={<>{params.subject === "chemistry" && <Link href="/chemistry" className="btn-ghost">Periodic table and reactions</Link>}<Link href="/studio" className="btn-ghost">Concept Studio</Link></>} />
      <LabBench areas={areas.map((a) => ({ name: a.name, items: a.keys.flatMap((k) => byKey.get(k) ?? []) })).filter((a) => a.items.length)} plotter={params.subject === "mathematics"} start={searchParams.open} />
    </div>
  );
}
