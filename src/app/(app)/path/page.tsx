import Link from "next/link";
import { ArrowRight, Route, TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { reviewDaysFor } from "@/lib/review-days";
import { chapterScores, masteryFor, nextTopics, prerequisitesOf, recoveryList, topicRevisionDue } from "@/lib/learn";
import { LEVELS } from "@/lib/mastery";
import { Card, PageHeader, SubjectChip } from "@/components/ui";
import { MasteryBadge } from "@/components/MasteryBadge";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Learning Path" };

export default async function LearningPath() {
  const user = await requireUser();
  const [topics, days] = await Promise.all([masteryFor(user.id), reviewDaysFor(user.id)]);
  const chapters = chapterScores(topics), fix = recoveryList(topics).slice(0, 5), next = nextTopics(topics.filter((t) => !fix.includes(t)));
  const now = new Date();
  const due = topics.map((t) => ({ t, at: topicRevisionDue(t, days) })).filter((x) => x.at && x.at <= now).sort((a, b) => a.at!.getTime() - b.at!.getTime()).slice(0, 6);
  return (
    <div className="space-y-8">
      <PageHeader title="Learning Path" subtitle="What to work on next, worked out from your own answers." />

      <section>
        <h2 className="h2 mb-1 flex items-center gap-2"><TriangleAlert size={18} className="text-amber-500" /> Fix these first</h2>
        <p className="muted mb-3 text-sm">Topics you keep getting wrong. Each one opens a short recovery lesson and a five-question check.</p>
        {fix.length ? <div className="stagger grid gap-4 md:grid-cols-2">{fix.map((t) => {
          const weak = prerequisitesOf(t.chapter).map((c) => chapters.get(c)).filter((c) => c && c.tried > 0 && c.score < 40).slice(0, 2);
          return (
            <Card key={t.id} className="card-lift flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><SubjectChip slug={t.subject} /><MasteryBadge level={t.mastery.level} /></div>
              <div><div className="font-display text-lg font-semibold">{t.name}</div><p className="muted text-sm">{t.wrongRecently} wrong in the last 30 days, {t.openMistakes} still unresolved</p></div>
              {weak.length > 0 && <p className="text-sm">It builds on {weak.map((c, i) => <span key={c!.slug}>{i > 0 && " and "}<Link href={`/chapter/${c!.slug}`} className="link">{c!.name}</Link></span>)}, which {weak.length > 1 ? "are" : "is"} weak too. Start there.</p>}
              <Link href={`/path/${t.slug}`} className="btn-primary mt-auto self-start">Start recovery <ArrowRight size={15} /></Link>
            </Card>
          );
        })}</div> : <Card><p className="text-sm">Nothing keeps going wrong right now. Topics appear here after repeated mistakes.</p></Card>}
      </section>

      {due.length > 0 && <section>
        <h2 className="h2 mb-3">Topics due for revision</h2>
        <Card><ul className="divide-y divide-[var(--border)] text-sm">{due.map(({ t, at }) => <li key={t.id}><Link href={`/path/${t.slug}`} className="flex items-center justify-between gap-3 py-2.5 hover:underline"><span><strong>{t.name}</strong> <span className="muted">{t.chapterName}</span></span><span className="muted shrink-0">due {fmtDate(at!)}</span></Link></li>)}</ul></Card>
      </section>}

      <section>
        <h2 className="h2 mb-3 flex items-center gap-2"><Route size={18} className="text-electric-500" /> Go on with</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{next.map((t) => (
          <Link key={t.id} href={t.mastery.tries ? `/path/${t.slug}` : `/topic/${t.slug}`} className="card card-pad card-lift block"><SubjectChip slug={t.subject} /><div className="mt-2 font-semibold">{t.name}</div><div className="muted text-xs">{t.chapterName}</div><div className="mt-3"><MasteryBadge level={t.mastery.level} /></div></Link>
        ))}</div>
      </section>

      <section>
        <h2 className="h2 mb-3">What the levels mean</h2>
        <Card><dl className="space-y-3 text-sm">{LEVELS.map((l) => <div key={l.key} className="grid gap-1 sm:grid-cols-[140px_1fr]"><dt><MasteryBadge level={l.key} /></dt><dd className="muted">{l.rule}</dd></div>)}</dl>
          <p className="muted mt-4 border-t border-[var(--border)] pt-3 text-xs">The score is the share right among your last 20 different questions. Recent and harder questions count more. Few answers give a low score until there are enough of them.</p></Card>
      </section>
    </div>
  );
}
