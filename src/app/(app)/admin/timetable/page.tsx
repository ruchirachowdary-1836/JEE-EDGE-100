import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Empty, PageHeader, Tabs } from "@/components/ui";
import { ensureTimetable, SCHEDULED } from "@/lib/timetable";
import { istDay } from "@/lib/utils";
import { stateOf } from "@/lib/timetable-plan";
import { AllButtons, PaperRow } from "./Controls";

export const metadata = { title: "Admin · Test timetable" };

export default async function AdminTimetable({ searchParams }: { searchParams: { month?: string } }) {
  await requireUser("ADMIN");
  await ensureTimetable();
  const now = new Date(), today = istDay(now);
  const papers = await db.mockExam.findMany({ where: SCHEDULED, orderBy: [{ opensAt: "asc" }, { id: "asc" }], select: { id: true, title: true, series: true, publishStatus: true, opensAt: true, closesAt: true, durationMin: true, _count: { select: { items: true, attempts: true } } } });
  const monthOf = (d: Date) => istDay(d).slice(0, 7), months = [...new Set(papers.map((p) => monthOf(p.opensAt!)))];
  const month = months.includes(searchParams.month ?? "") ? searchParams.month! : months.find((m) => m >= today.slice(0, 7)) ?? months.at(-1) ?? "";
  const list = papers.filter((p) => monthOf(p.opensAt!) === month), coming = papers.filter((p) => p.closesAt! > now), held = coming.filter((p) => stateOf(p, now) === "HOLD").length;
  const name = (m: string) => new Date(`${m}-15T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
  return (
    <div>
      <PageHeader title="Test timetable" subtitle="Two DPPs every Tuesday, Thursday and Saturday, and a weekly test every Sunday at 6 pm, until May 2027." actions={<Link href="/admin/results" className="btn-ghost">Exam marks</Link>} />
      <div className="card card-pad mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-xl text-sm"><strong>{coming.length - held} of {coming.length} coming papers will publish by themselves on time.</strong>{held > 0 && ` ${held} on hold: students cannot see ${held === 1 ? "it" : "them"} until you publish.`}<span className="muted block">Questions are chosen two weeks before a paper opens. Open a paper to check, change or print them.</span></p>
        <AllButtons />
      </div>
      <Tabs active={month} tabs={months.map((m) => ({ key: m, label: name(m), href: `/admin/timetable?month=${m}` }))} />
      {list.length ? <ul className="card mt-4 divide-y divide-[var(--border)]">{list.map((p) => <PaperRow key={`${p.id}${p.publishStatus}${p.opensAt}${p.closesAt}`} p={{ id: p.id, title: p.title, weekly: p.series === "WEEKLY", state: stateOf(p, now), opensAt: p.opensAt!.toISOString(), closesAt: p.closesAt!.toISOString(), minutes: p.durationMin, questions: p._count.items, attempts: p._count.attempts }} />)}</ul> : <Empty title="No papers this month" />}
    </div>
  );
}
