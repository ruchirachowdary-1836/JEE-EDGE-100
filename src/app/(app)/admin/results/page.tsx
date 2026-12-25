import Link from "next/link";
import { Download, Users, FileCheck2, Percent, CalendarDays } from "lucide-react";
import { Card, Empty, PageHeader, Stat } from "@/components/ui";
import { BarSeries } from "@/components/charts";
import { fmtDate, istDay, pct } from "@/lib/utils";
import { allResults, filterResults, LIST_CAP, type ResultFilter } from "@/lib/site-results";

export const metadata = { title: "Students & marks" };
const PER_PAGE = 50;

export default async function ResultsAdmin({ searchParams }: { searchParams: ResultFilter & { page?: string } }) {
  const { rows, capped } = await allResults();
  const list = filterResults(rows, searchParams);
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(searchParams.page) || 1));
  const exams = [...new Set(rows.map((r) => r.title))].sort();
  const students = new Set(rows.map((r) => `${r.source}:${r.studentRef}`)).size;
  const avg = list.length ? Math.round(list.reduce((a, r) => a + pct(r.score, r.max), 0) / list.length) : 0;
  const today = istDay();
  const bands = [["Below 20%", -100, 20], ["20-39%", 20, 40], ["40-59%", 40, 60], ["60-79%", 60, 80], ["80% and up", 80, 101]] as const;
  const dist = bands.map(([band, lo, hi]) => ({ band, Exams: list.filter((r) => { const p = (r.score / (r.max || 1)) * 100; return p >= lo && p < hi; }).length }));
  const qs = (o: Record<string, string>) => new URLSearchParams(Object.entries({ q: searchParams.q ?? "", exam: searchParams.exam ?? "", sort: searchParams.sort ?? "", ...o }).filter(([, v]) => v)).toString();

  return (
    <div>
      <PageHeader title="Students & marks" subtitle="Everyone who finished an exam: public-site students who agreed to share their details, and signed-in students."
        actions={<a className="btn-ghost" href={`/api/admin/results?${qs({})}`}><Download size={15} /> Export CSV</a>} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={<Users size={18} />} label="Students" value={students} />
        <Stat icon={<FileCheck2 size={18} />} label="Exams finished" value={rows.length} />
        <Stat icon={<CalendarDays size={18} />} label="Finished today" value={rows.filter((r) => istDay(r.takenAt) === today).length} />
        <Stat icon={<Percent size={18} />} label="Average marks" value={list.length ? `${avg}%` : "—"} hint="of the exams listed below" />
      </div>
      <form className="card card-pad mb-4 flex flex-wrap items-end gap-3" action="/admin/results">
        <label className="min-w-[14rem] flex-1 text-sm font-semibold">Search<input name="q" className="input mt-1" placeholder="Name, school, city, email or phone" defaultValue={searchParams.q} /></label>
        <label className="text-sm font-semibold">Exam<select name="exam" className="input mt-1 max-w-xs" defaultValue={searchParams.exam ?? ""}><option value="">All exams</option>{exams.map((e) => <option key={e}>{e}</option>)}</select></label>
        <label className="text-sm font-semibold">Order<select name="sort" className="input mt-1" defaultValue={searchParams.sort ?? ""}><option value="">Newest first</option><option value="high">Highest marks</option><option value="low">Lowest marks</option><option value="name">Name</option></select></label>
        <button className="btn-primary">Apply</button>
        {(searchParams.q || searchParams.exam || searchParams.sort) && <Link href="/admin/results" className="btn-ghost">Clear</Link>}
      </form>
      {capped && <p className="mb-3 text-sm text-amber-600">Showing the latest {LIST_CAP} exams from each source. Older ones are stored but not listed.</p>}
      {list.length === 0 ? <Empty title={rows.length ? "No match" : "No results yet"}>{rows.length ? "Try a shorter search or clear the filters." : "Results appear here after a student finishes an exam and has agreed to share it."}</Empty> : (
        <>
          <Card className="mb-4 overflow-x-auto !p-0">
            <table className="w-full min-w-[820px] text-sm">
              <thead><tr className="muted border-b border-[var(--border)] text-left text-xs uppercase"><th className="p-3">Student</th><th className="p-3">Details</th><th className="p-3">Exam</th><th className="p-3 text-right">Marks</th><th className="p-3">Right / wrong / blank</th><th className="p-3">Date</th></tr></thead>
              <tbody>{list.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((r) => (
                <tr key={`${r.source}${r.id}`} className="border-b border-[var(--border)] last:border-0">
                  <td className="p-3"><Link href={`/admin/results/${r.source}/${r.id}`} className="link font-semibold">{r.name}</Link><div className="muted text-xs">{r.source === "app" ? "Signed-in student" : r.className || "Public site"}</div></td>
                  <td className="p-3 text-xs"><div>{[r.school, r.place].filter(Boolean).join(" · ") || "—"}</div><div className="muted">{[r.email, r.phone].filter(Boolean).join(" · ")}</div></td>
                  <td className="p-3">{r.title}</td>
                  <td className="whitespace-nowrap p-3 text-right font-semibold">{r.score} / {r.max}</td>
                  <td className="whitespace-nowrap p-3"><span className="text-emerald-500">{r.correct}</span> / <span className="text-rose-500">{r.incorrect}</span> / {r.unattempted}</td>
                  <td className="whitespace-nowrap p-3">{fmtDate(r.takenAt)}</td>
                </tr>
              ))}</tbody>
            </table>
          </Card>
          {pages > 1 && <div className="mb-6 flex items-center justify-center gap-3 text-sm">{page > 1 && <Link className="btn-ghost" href={`/admin/results?${qs({ page: String(page - 1) })}`}>Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="btn-ghost" href={`/admin/results?${qs({ page: String(page + 1) })}`}>Next</Link>}</div>}
          <Card><h2 className="h2 mb-2">Marks distribution</h2><p className="muted mb-2 text-sm">Exams listed above, by percentage of maximum marks.</p><BarSeries data={dist} xKey="band" bars={[{ key: "Exams", color: "#2b8cff" }]} height={220} /></Card>
        </>
      )}
    </div>
  );
}
