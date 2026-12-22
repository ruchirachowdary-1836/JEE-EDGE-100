import Link from "next/link";
import { FileClock, ArrowRight, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { fmtDuration } from "@/lib/utils";
import { MOCK_PAPERS } from "@site/lib/mocks";
import { MockScores } from "./MockScores";

export const metadata = { title: "Year-wise mocks 2022–2026" };

export default function PyqPage() {
  return (
    <div>
      <PageHeader eyebrow="Full papers" title="Year-wise mock papers · 2022–2026"
        subtitle="One full JEE Main paper for each of the last five years, in that year's exact pattern, with a 3-hour timer, subject tabs, an NTA-style palette, +4 / −1 marking, full solutions and a Mock Analyzer." />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[...MOCK_PAPERS].reverse().map((p) => (
          <Link key={p.year} href={`/pyq/${p.slug}`} className="card card-pad block transition hover:-translate-y-0.5 hover:border-electric-400">
            <div className="flex items-center gap-2"><FileClock className="text-electric-500" size={20} /><span className="font-display text-2xl font-bold">{p.year}</span><MockScores slug={p.slug} /></div>
            <div className="mt-1 font-semibold">{p.title}</div>
            <div className="muted mt-1 text-sm">{p.total} questions · {p.maxMarks} marks · {fmtDuration(p.durationSec)}</div>
            <div className="muted text-sm">{p.patternShort}</div>
            <div className="link mt-3 flex items-center gap-1 text-sm">Open paper <ArrowRight size={14} /></div>
          </Link>
        ))}
      </div>
      <div className="card card-pad mt-6 text-sm">
        <div className="h2 mb-2">About these papers</div>
        <p className="muted">Each paper reproduces the <b>pattern</b> of that year&apos;s JEE Main — number of questions, sections, the “attempt any 5 of 10” numerical rule used from 2021 to 2024, marking and duration — and spreads questions across every chapter. The questions themselves are JEE EDGE 100&apos;s original, solution-checked questions, not the actual NTA questions, so you never practise from a mis-remembered or wrongly keyed paper.</p>
        <p className="muted mt-2">For the real shift-wise papers and final answer keys, use NTA&apos;s official site, then come back here to analyse your mistakes.</p>
        <a href="https://jeemain.nta.nic.in/" target="_blank" rel="noreferrer" className="link mt-2 inline-flex items-center gap-1">jeemain.nta.nic.in <ExternalLink size={13} /></a>
      </div>
    </div>
  );
}
