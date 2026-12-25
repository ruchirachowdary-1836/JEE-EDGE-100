import Link from "next/link";
import { Download, Users, FileCheck2, UserPlus, UserX } from "lucide-react";
import { Card, Empty, PageHeader, Stat } from "@/components/ui";
import { fmtDate, istDay } from "@/lib/utils";
import { isSample } from "@/lib/sample";
import { SampleTag } from "@/components/SampleTag";
import { SampleButton } from "./SampleButton";
import { allStudents, filterStudents, type StudentFilter } from "@/lib/site-results";

export const metadata = { title: "Students" };
const PER_PAGE = 50;

export default async function StudentsAdmin({ searchParams }: { searchParams: StudentFilter & { page?: string } }) {
  const all = await allStudents();
  const samples = all.filter((s) => isSample(s.id)).length;
  const list = filterStudents(all, searchParams);
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(searchParams.page) || 1));
  const weekAgo = Date.now() - 7 * 86400_000, today = istDay();
  const qs = (o: Record<string, string>) => new URLSearchParams(Object.entries({ q: searchParams.q ?? "", show: searchParams.show ?? "", sort: searchParams.sort ?? "", ...o }).filter(([, v]) => v)).toString();
  return (
    <div>
      <PageHeader title="Students" subtitle="Everyone who created an account, with contact details and marks. Open a name for the full record."
        actions={<><SampleButton present={samples > 0} /><a className="btn-ghost" href={`/api/admin/students?${qs({})}`}><Download size={15} /> Export CSV</a></>} />
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat icon={<Users size={18} />} label="Students" value={all.length} hint={samples ? `${samples} sample, ${all.length - samples} real` : undefined} />
        <Stat icon={<UserPlus size={18} />} label="Joined in 7 days" value={all.filter((s) => s.joinedAt.getTime() >= weekAgo).length} hint={`${all.filter((s) => istDay(s.joinedAt) === today).length} today`} />
        <Stat icon={<FileCheck2 size={18} />} label="Exams finished" value={all.reduce((a, s) => a + s.exams, 0)} />
        <Stat icon={<UserX size={18} />} label="No exam yet" value={all.filter((s) => !s.exams).length} />
      </div>
      <form className="card card-pad mb-4 flex flex-wrap items-end gap-3" action="/admin/students">
        <label className="min-w-[14rem] flex-1 text-sm font-semibold">Search<input name="q" className="input mt-1" placeholder="Name, email, phone, school or city" defaultValue={searchParams.q} /></label>
        <label className="text-sm font-semibold">Show<select name="show" className="input mt-1" defaultValue={searchParams.show ?? ""}><option value="">All students</option><option value="taken">With exams</option><option value="none">No exam yet</option></select></label>
        <label className="text-sm font-semibold">Order<select name="sort" className="input mt-1" defaultValue={searchParams.sort ?? ""}><option value="">Newest first</option><option value="high">Highest average</option><option value="low">Lowest average</option><option value="exams">Most exams</option><option value="name">Name</option></select></label>
        <button className="btn-primary">Apply</button>
        {(searchParams.q || searchParams.show || searchParams.sort) && <Link href="/admin/students" className="btn-ghost">Clear</Link>}
      </form>
      {list.length === 0 ? <Empty title={all.length ? "No match" : "No students yet"}>{all.length ? "Try a shorter search or clear the filters." : "Students appear here as soon as they create an account."}</Empty> : (
        <Card className="mb-4 overflow-x-auto !p-0">
          <table className="w-full min-w-[860px] text-sm">
            <thead><tr className="muted border-b border-[var(--border)] text-left text-xs uppercase"><th className="p-3">Student</th><th className="p-3">Contact</th><th className="p-3">School / place</th><th className="p-3 text-right">Exams</th><th className="p-3 text-right">Average</th><th className="p-3 text-right">Best</th><th className="p-3">Last exam</th><th className="p-3">Joined</th></tr></thead>
            <tbody>{list.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((s) => (
              <tr key={s.source + s.id} className="border-b border-[var(--border)] last:border-0">
                <td className="p-3"><Link className="link font-semibold" href={`/admin/students/${s.source}/${s.id}`}>{s.name}</Link><SampleTag id={s.id} /><div className="muted text-xs">{s.source === "app" ? "Study app" : s.className}</div></td>
                <td className="p-3 text-xs"><div>{s.email}</div><div className="muted">{s.phone || "—"}</div></td>
                <td className="p-3 text-xs">{[s.school, s.place].filter(Boolean).join(" · ") || "—"}</td>
                <td className="p-3 text-right">{s.exams}</td>
                <td className="p-3 text-right font-semibold">{s.average === null ? "—" : `${s.average}%`}</td>
                <td className="p-3 text-right">{s.best === null ? "—" : `${s.best}%`}</td>
                <td className="whitespace-nowrap p-3">{s.lastExamAt ? fmtDate(s.lastExamAt) : "—"}</td>
                <td className="whitespace-nowrap p-3">{fmtDate(s.joinedAt)}</td>
              </tr>
            ))}</tbody>
          </table>
        </Card>
      )}
      {pages > 1 && <div className="flex items-center justify-center gap-3 text-sm">{page > 1 && <Link className="btn-ghost" href={`/admin/students?${qs({ page: String(page - 1) })}`}>Previous</Link>}<span>Page {page} of {pages}</span>{page < pages && <Link className="btn-ghost" href={`/admin/students?${qs({ page: String(page + 1) })}`}>Next</Link>}</div>}
    </div>
  );
}
