import Link from "next/link";
import { Lock, Unlock } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { topicStats, emptyStat } from "@/lib/progress";
import { getSettings } from "@/lib/config";
import { SUBJECT_META } from "@/lib/utils";
import { Panels } from "@/components/Panels";
import { PageHeader, StageBadge } from "@/components/ui";
import { GYM_LEVELS } from "@/lib/levels";

export const metadata = { title: "Question Gym" };

export default async function GymPage() {
  const user = await requireUser();
  const settings = await getSettings();
  const topics = await db.topic.findMany({
    where: { questions: { some: { source: "PRACTICE", publishStatus: "PUBLISHED", reserved: false, level: { not: null } } } },
    include: { chapter: { include: { subject: true } }, _count: { select: { questions: { where: { source: "PRACTICE", publishStatus: "PUBLISHED", reserved: false } } } } },
    orderBy: [{ chapter: { subject: { order: "asc" } } }, { chapter: { order: "asc" } }, { order: "asc" }],
  });
  const stats = await topicStats(user.id, topics.map((t) => t.id));
  return (
    <div>
      <PageHeader title="Question Gym" subtitle="Pick a topic and work up through five levels." />
      <details className="card card-pad mb-6">
        <summary className="cursor-pointer font-semibold">How the five levels work</summary>
        <p className="muted mt-2 text-sm">The next level opens after you attempt at least {settings.gym.minCompletion}% of a level&apos;s questions with {settings.gym.minAccuracy}% accuracy or better. Every attempt counts, including retries.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-5">
          {GYM_LEVELS.map((l) => (
            <div key={l.level} className="rounded-xl bg-[var(--surface-2)] p-3">
              <div className="text-xs font-bold text-violet-500">Level {l.level}</div>
              <div className="text-sm font-semibold">{l.name}</div>
              <div className="muted mt-1 text-xs">{l.description}</div>
            </div>
          ))}
        </div>
      </details>
      <Panels label="Subjects" panels={[...new Set(topics.map((t) => t.chapter.subject.slug))].map((slug) => ({
        key: slug, label: SUBJECT_META[slug]?.name ?? slug, color: SUBJECT_META[slug]?.color,
        content: <div className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {topics.filter((t) => t.chapter.subject.slug === slug).map((t) => {
          const s = stats.get(t.id) ?? emptyStat(t.id);
          return (
            <Link key={t.id} href={`/gym/${t.slug}`} className="card card-pad card-lift block">
              <div className="mb-1 flex items-start justify-between gap-2"><div className="font-display font-semibold">{t.name}</div><StageBadge stage={s.stage} /></div>
              <div className="muted text-xs">{t.chapter.name} · {t._count.questions} questions</div>
              <div className="mt-4 flex gap-1.5">
                {[1, 2, 3, 4, 5].map((l) => {
                  const cleared = s.clearedLevels.includes(l);
                  const open = l <= s.levelUnlocked;
                  return (
                    <div key={l} className={`flex h-9 flex-1 items-center justify-center rounded-lg text-xs font-bold ${cleared ? "bg-emerald-500 text-white" : open ? "bg-electric-500/15 text-electric-600 dark:text-electric-300" : "bg-[var(--surface-2)] text-slate-400"}`}>
                      {open ? (cleared ? `L${l} ✓` : <span className="flex items-center gap-1"><Unlock size={11} />L{l}</span>) : <span className="flex items-center gap-1"><Lock size={11} />L{l}</span>}
                    </div>
                  );
                })}
              </div>
              {s.attempts > 0 && <div className="muted mt-2 text-xs">{s.attempts} attempts · {s.accuracy}% accuracy</div>}
            </Link>
          );
        })}
      </div>,
      }))} />
    </div>
  );
}
