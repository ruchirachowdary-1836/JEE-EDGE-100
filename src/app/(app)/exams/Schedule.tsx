import Link from "next/link";
import { FileText, PlayCircle, Printer } from "lucide-react";
import { Card } from "@/components/ui";
import { cn } from "@/lib/utils";
import { when } from "@/lib/timetable-plan";

type Paper = { id: string; title: string; description: string; series: string; ranked: boolean; opensAt: Date | null; closesAt: Date | null; durationMin: number; attempts: { id: string; status: string }[] };

/** The DPPs and Sunday tests: open now, coming this week, and the last month's papers to catch up on. */
export function Schedule({ list, now }: { list: Paper[]; now: Date }) {
  const open = list.filter((p) => p.opensAt! <= now && p.closesAt! > now), coming = list.filter((p) => p.opensAt! > now), past = list.filter((p) => p.closesAt! <= now).reverse();
  const start = (p: Paper) => { const live = p.attempts.find((a) => a.status === "IN_PROGRESS"), done = p.attempts[0]; return <Link href={live ? `/exams/${live.id}` : done ? `/exams/${done.id}/result` : `/exam-check/${p.id}`} className={cn("shrink-0", done && !live ? "btn-ghost" : "btn-primary")}><PlayCircle size={16} /> {live ? "Resume" : done ? "See result" : "Start"}</Link>; };
  const paper = (p: Paper) => <Link href={`/papers/${p.id}`} className="btn-ghost shrink-0"><Printer size={15} /> Paper</Link>;
  return (
    <section id="dpp" className="scroll-mt-20 space-y-3 pb-3">
      <div><h2 className="h2">DPPs and weekly tests</h2><p className="muted text-sm">Two DPPs every Tuesday, Thursday and Saturday, and a weekly test every Sunday at 6 pm.</p></div>
      {open.map((p) => (
        <Card key={p.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div><div className="flex items-center gap-2 font-display font-semibold"><FileText size={16} className="shrink-0 text-electric-500" /> {p.title}</div><p className="muted text-sm">{p.durationMin} minutes, closes {when(p.closesAt!)}</p><p className="muted mt-1 text-xs">{p.description}</p></div>
          <div className="flex shrink-0 flex-wrap gap-2">{!p.ranked && paper(p)}{start(p)}</div>
        </Card>
      ))}
      {!open.length && <p className="muted text-sm">Nothing is open right now.</p>}
      {coming.length > 0 && <Card><h3 className="mb-2 font-semibold">Coming this week</h3><ul className="space-y-1.5 text-sm">{coming.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-4"><span>{p.title}</span><span className="muted">Opens {when(p.opensAt!)}</span></li>)}</ul></Card>}
      {past.length > 0 && <details className="card card-pad"><summary className="cursor-pointer font-semibold">Past papers from the last 30 days ({past.length})</summary><ul className="mt-3 divide-y divide-[var(--border)]">{past.map((p) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span>{p.title}</span><span className="flex flex-wrap gap-2">{paper(p)}{start(p)}</span></li>)}</ul></details>}
    </section>
  );
}
