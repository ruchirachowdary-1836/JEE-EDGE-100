import { ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { NEWS_CHECKED, OFFICIAL_LINKS } from "@content/news-2027";
import { fmtDate } from "@/lib/utils";
import { NewsBoard } from "./NewsBoard";

export const metadata = { title: "JEE 2027 news and dates" };

export default function NewsPage() {
  return (
    <div>
      <PageHeader eyebrow="For the 2027 batch" title="JEE 2027 news and dates" subtitle={<>Every update that matters for JEE Main and JEE Advanced 2027, with a link to the source. Last checked {fmtDate(NEWS_CHECKED)}. Dates can change, so confirm on the official site before you act.</>} />
      <NewsBoard />
      <section className="mt-10">
        <h2 className="h2 mb-4">Official links</h2>
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-3">
          {OFFICIAL_LINKS.map((g) => (
            <div key={g.group}><h3 className="mb-2 font-semibold">{g.group}</h3><ul className="space-y-1.5 text-sm">{g.links.map(([label, url]) => <li key={url}><a className="link inline-flex items-center gap-1" href={url} target="_blank" rel="noreferrer">{label} <ExternalLink size={12} /></a></li>)}</ul></div>
          ))}
        </div>
      </section>
    </div>
  );
}
