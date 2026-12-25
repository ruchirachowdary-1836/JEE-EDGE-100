import Link from "next/link";
import { Download, Eye } from "lucide-react";
import { papersByYear, PYQ_PAPERS, type PyqPaper } from "@/lib/pyqPapers";
import { cn } from "@/lib/utils";

const on = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });

function Shift({ p }: { p: PyqPaper }) {
  const url = `/api/pyq-papers/${p.id}`, name = `${on(p.date, { day: "numeric", month: "long", year: "numeric" })}, Shift ${p.shift}`;
  return (
    <li className="flex items-center gap-2 py-2.5">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">Shift {p.shift}{p.paper === "B.Arch" && <span className="chip ml-2 bg-violet-500/10 text-violet-600 dark:text-violet-300">B.Arch</span>}</div>
        <div className="muted text-xs">{p.questions} questions, {(p.bytes / 1048576).toFixed(1)} MB</div>
        {p.translated > 0 && <div className="muted text-xs">{p.translated} translated from Hindi</div>}
      </div>
      <a href={url} target="_blank" rel="noopener" className="btn-primary !px-3" aria-label={`Open the paper of ${name}`}><Eye size={15} /> Open</a>
      <a href={`${url}?download=1`} className="btn-ghost !px-2.5" aria-label={`Download the paper of ${name}`} title="Download"><Download size={16} /></a>
    </li>
  );
}

/** One year of papers at a time: pick a year, then a date. */
export function PaperLibrary({ year, years }: { year: number; years: number[] }) {
  const shown = papersByYear(year)[0];
  return (
    <section className="mb-10" aria-labelledby="papers">
      <h2 id="papers" className="h2">1. Choose a year</h2>
      <div className="stagger mb-8 mt-3 flex flex-wrap gap-3">
        {years.map((y) => (
          <Link key={y} href={`/pyq?year=${y}`} scroll={false} aria-current={y === year ? "true" : undefined}
            className={cn("card card-lift min-w-[8.5rem] px-5 py-3", y === year && "!border-electric-600 !bg-electric-600 text-white")}>
            <div className="font-display text-2xl font-bold">{y}</div>
            <div className={cn("text-xs", y !== year && "muted")}>{PYQ_PAPERS.filter((p) => p.year === y).length} papers</div>
          </Link>
        ))}
      </div>
      <h2 className="h2">2. Open a paper</h2>
      <p className="muted text-sm">Questions only, without answer keys. Questions by the National Testing Agency (NTA), laid out again by JEE EDGE 100.</p>
      {!shown && <p className="muted card card-pad mt-4 text-sm">No {year} papers have been added yet.</p>}
      {shown?.sessions.map((s) => {
        const months = [...new Set(s.papers.map((p) => on(p.date, { month: "long" })))].join(" and ");
        return (
          <div key={s.session} className="mt-5">
            <h3 className="mb-3 font-semibold">{months} {year} <span className="muted text-sm font-normal">Session {s.session}</span></h3>
            <div className="stagger grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
              {[...new Set(s.papers.map((p) => p.date))].map((d) => (
                <div key={d} className="card flex gap-4 p-4 transition-colors duration-300 hover:border-electric-400">
                  <div className="grid h-16 w-14 shrink-0 content-center rounded-xl bg-electric-500/10 text-center text-electric-700 dark:text-electric-300">
                    <span className="font-display text-2xl font-bold leading-none">{on(d, { day: "numeric" })}</span><span className="mt-1 text-xs font-semibold">{on(d, { month: "short" })}</span>
                  </div>
                  <ul className="-my-1 min-w-0 flex-1 divide-y divide-[var(--border)]">{s.papers.filter((p) => p.date === d).map((p) => <Shift key={p.id} p={p} />)}</ul>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
