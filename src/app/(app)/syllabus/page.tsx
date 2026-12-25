import { SyllabusSourceCard } from "@/components/SyllabusScope";
import { SYLLABUS } from "@content/syllabus";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { syllabusWithStats } from "@/lib/queries";
import { getSettings } from "@/lib/config";
import { Panels } from "@/components/Panels";
import { PageHeader, ProgressBar } from "@/components/ui";
import { SUBJECT_META } from "@/lib/utils";

export const metadata = { title: "Syllabus" };

export default async function SyllabusPage() {
  const user = await requireUser();
  const [subjects, settings] = await Promise.all([syllabusWithStats(user.id), getSettings()]);
  return (
    <div>
      <PageHeader title="Syllabus & Notes" subtitle="Pick a subject, then a chapter to read its notes." />
      <Panels label="Subjects" panels={subjects.map((s) => ({
        key: s.slug, label: s.name, color: SUBJECT_META[s.slug].color,
        content: (
          <>
            <ProgressBar value={s.studiedPct} color={SUBJECT_META[s.slug].bg} label={`${s.name} topics studied`} className="mb-6" />
            {[...new Set(s.chapters.map((c) => c.unit ?? ""))].map((u) => (
              <section key={u} className="mb-8">
                {u && <h2 className="h2 mb-3">{u}</h2>}
                <div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {s.chapters.filter((c) => (c.unit ?? "") === u).map((c) => (
                    <Link key={c.id} href={`/chapter/${c.slug}`} className="card card-lift block p-4">
                      <span className="flex items-start justify-between gap-3"><span className="text-sm font-semibold">{c.name}</span><span className="muted shrink-0 text-xs tabular-nums">{c.studiedPct}%</span></span>
                      {c.syllabusStatus === "ENRICHMENT" && <span className="chip mt-1 bg-violet-500/10 text-violet-600 dark:text-violet-300">Enrichment</span>}
                      <ProgressBar value={c.studiedPct} color={SUBJECT_META[s.slug].bg} className="mt-3" />
                    </Link>
                  ))}
                </div>
              </section>
            ))}
            <Link href={`/syllabus/${s.slug}`} className="btn-ghost">See {s.name} topic by topic</Link>
          </>
        ),
      }))} />
      <div className="mt-10">
        <SyllabusSourceCard beyondCount={SYLLABUS.flatMap((s) => s.chapters.flatMap((c) => c.topics.flatMap((t) => t.beyondMain ?? []))).length} />
        <p className="muted mt-3 text-xs">Chapter list based on the {settings.syllabus.version}. {settings.syllabus.note}</p>
      </div>
    </div>
  );
}
