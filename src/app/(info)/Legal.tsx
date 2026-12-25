import type { ReactNode } from "react";

export function Legal({ title, updated, sections }: { title: string; updated: string; sections: [string, ReactNode][] }) {
  return (
    <article>
      <h1 className="font-display text-4xl font-bold tracking-tight">{title}</h1>
      <p className="muted mt-2 text-sm">Last updated {updated}</p>
      {sections.map(([h, body]) => <section key={h} className="mt-8"><h2 className="font-display text-xl font-semibold">{h}</h2><div className="mt-2 space-y-3 leading-relaxed">{body}</div></section>)}
    </article>
  );
}
