import Link from "next/link";
import { ProgressBar } from "@/components/ui";
import { TYPE_LABEL, type QType } from "@/lib/advanced";
import { pyqInsights } from "@/lib/pyq-insights";
import { SUBJECT_META } from "@/lib/utils";

const LEVEL: Record<string, string> = { EASY: "Easy", MEDIUM: "Medium", HARD: "Hard" };
/** What the past questions in the bank ask, and how the student does on them. Shown only when there are some. */
export async function Insights({ userId }: { userId: string }) {
  const d = await pyqInsights(userId);
  if (!d) return null;
  const share = (n: number) => Math.round((n / d.total) * 100);
  const bars = (title: string, rows: { key: string; name: string; n: number }[]) => <div><h3 className="mb-2 text-sm font-semibold">{title}</h3><ul className="space-y-2">{rows.map((r) => <li key={r.key}><ProgressBar value={share(r.n)} label={`${r.name} (${r.n})`} /></li>)}</ul></div>;
  return (
    <section className="card card-pad mb-6">
      <h2 className="h2">What these papers ask</h2>
      <p className="muted mb-4 text-sm">Counted from the {d.total} past questions in this bank only. It does not predict the next paper. You have tried {d.tried} of them{d.tried ? ` and got ${d.right} right last time` : ""}.</p>
      <div className="grid gap-6 md:grid-cols-3">{bars("Subjects", d.subjects.map((s) => ({ ...s, name: SUBJECT_META[s.key]?.name ?? s.key })))}{bars("Difficulty", d.difficulty.map((s) => ({ ...s, name: LEVEL[s.key] ?? s.key })))}{bars("Question types", d.types.map((s) => ({ ...s, name: TYPE_LABEL[s.key as QType] })))}</div>
      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div><h3 className="mb-2 text-sm font-semibold">Asked most often</h3><ul className="space-y-1 text-sm">{d.topics.map((t) => <li key={t.key} className="flex justify-between gap-3"><Link href={`/topic/${t.key}`} className="link">{t.name}</Link><span className="muted shrink-0">{t.n} asked{t.tried > 0 && `, ${t.right} of ${t.tried} right`}</span></li>)}</ul></div>
        <div><h3 className="mb-2 text-sm font-semibold">By year</h3><ul className="space-y-1 text-sm">{d.years.map((y) => <li key={y.key} className="flex justify-between gap-3"><Link href={`/pyq?year=${y.key}`} className="link">{y.key}</Link><span className="muted">{y.n} questions{y.tried > 0 && `, ${y.right} of ${y.tried} right`}</span></li>)}</ul></div>
      </div>
    </section>
  );
}
