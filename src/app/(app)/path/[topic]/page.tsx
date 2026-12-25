import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { chapterScores, masteryFor, prerequisitesOf } from "@/lib/learn";
import { Card, PageHeader } from "@/components/ui";
import { MasteryBadge } from "@/components/MasteryBadge";
import { Inline, Rich } from "@/components/Rich";
import { MISTAKE_LABELS } from "@/lib/utils";
import { AdaptiveSet } from "./AdaptiveSet";

export const metadata = { title: "Recovery lesson" };
const LESSON = ["concept", "principles", "formulas", "traps"];

export default async function Recovery({ params }: { params: { topic: string } }) {
  const user = await requireUser();
  const topic = await db.topic.findUnique({ where: { slug: params.topic }, include: { chapter: true, note: true } });
  if (!topic) notFound();
  const [all, mistakes, count] = await Promise.all([
    masteryFor(user.id),
    db.mistakeEntry.findMany({ where: { userId: user.id, resolved: false, question: { topicId: topic.id } }, orderBy: { updatedAt: "desc" }, take: 6, include: { question: { select: { id: true, conceptTested: true, commonMistakes: true } } } }),
    db.question.count({ where: { topicId: topic.id, publishStatus: "PUBLISHED", reserved: false, level: { not: null } } }),
  ]);
  const me = all.find((t) => t.id === topic.id), chapters = chapterScores(all);
  const pre = prerequisitesOf(topic.chapter.slug).map((c) => chapters.get(c)).filter((c) => !!c).slice(0, 4);
  const sections = ((topic.note?.publishStatus === "PUBLISHED" ? topic.note.sections : []) as { key: string; title: string; body: string }[]).filter((s) => LESSON.includes(s.key));
  const cats = Object.entries(mistakes.reduce<Record<string, number>>((a, m) => (m.category ? { ...a, [m.category]: (a[m.category] ?? 0) + 1 } : a), {})).sort((a, b) => b[1] - a[1]);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader eyebrow={topic.chapter.name} title={topic.name} subtitle={me && <span className="flex flex-wrap items-center gap-2"><MasteryBadge level={me.mastery.level} /> score {me.mastery.score} from {me.mastery.questions} {me.mastery.questions === 1 ? "question" : "questions"}{me.mastery.pace && <>, {me.mastery.pace > 1.3 ? "slower than" : me.mastery.pace < 0.8 ? "faster than" : "close to"} the usual time</>}</span>} actions={<Link href="/path" className="btn-ghost">Learning Path</Link>} />

      <Card>
        <h2 className="h2 mb-3">1. What went wrong</h2>
        {mistakes.length ? <>
          {cats.length > 0 && <p className="mb-3 text-sm">Your most common reason here: <strong>{MISTAKE_LABELS[cats[0][0]]}</strong> ({cats[0][1]} of {mistakes.length}).</p>}
          <ul className="space-y-2 text-sm">{mistakes.map((m) => <li key={m.id} className="rounded-xl bg-[var(--surface-2)] p-3"><Link href={`/q/${m.question.id}`} className="font-semibold hover:underline"><Inline text={m.question.conceptTested || "Question"} /></Link>{m.question.commonMistakes && <div className="muted mt-1"><Inline text={m.question.commonMistakes} /></div>}</li>)}</ul>
          <Link href="/mistakes" className="link mt-3 inline-block text-sm">See what each mistake probably was</Link>
        </> : <p className="muted text-sm">No open mistakes in this topic. The lesson and the check below still work as revision.</p>}
      </Card>

      {pre.length > 0 && <Card>
        <h2 className="h2 mb-3">2. What it builds on</h2>
        <ul className="grid gap-2 sm:grid-cols-2">{pre.map((c) => <li key={c.slug}><Link href={`/chapter/${c.slug}`} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm hover:border-electric-400"><span className="font-semibold">{c.name}</span><span className={c.tried === 0 ? "muted" : c.score < 40 ? "text-rose-600 dark:text-rose-400" : "muted"}>{c.tried === 0 ? "not tested yet" : c.score < 40 ? `weak, ${c.score}` : `score ${c.score}`}</span></Link></li>)}</ul>
      </Card>}

      <Card>
        <h2 className="h2 mb-3">{pre.length ? 3 : 2}. Recovery lesson</h2>
        {sections.length ? <div className="space-y-5">{sections.map((s) => <section key={s.key}><h3 className="mb-1 font-semibold">{s.title}</h3><Rich text={s.body} className="text-sm" /></section>)}</div> : <p className="muted text-sm">There are no published notes for this topic yet.</p>}
        <Link href={`/topic/${topic.slug}`} className="btn-ghost mt-4">Full notes</Link>
      </Card>

      <section>
        <h2 className="h2 mb-1">{pre.length ? 4 : 3}. Practise and check</h2>
        <p className="muted mb-3 text-sm">The next question gets harder after two right answers and easier after a wrong one. Four right out of five passes.</p>
        {count >= 5 ? <AdaptiveSet topic={topic.slug} /> : <p className="muted text-sm">This topic has only {count} practice {count === 1 ? "question" : "questions"}, so there is no check yet. <Link href={`/gym/${topic.slug}`} className="link">Practise them in Question Gym</Link>.</p>}
      </section>
    </div>
  );
}
