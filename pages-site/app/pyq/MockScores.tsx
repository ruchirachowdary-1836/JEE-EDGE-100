"use client";

import { useEffect, useState } from "react";
import { load } from "@site/lib/progress";

/** Best score so far on a year-wise paper, read from this browser. */
export function MockScores({ slug }: { slug: string }) {
  const [txt, setTxt] = useState("");
  useEffect(() => {
    const runs = load().tests.filter((t) => t.kind === `mock-${slug}`);
    if (runs.length) { const best = runs.reduce((a, b) => (b.score > a.score ? b : a)); setTxt(`Best ${best.score}/${best.max}`); }
  }, [slug]);
  return txt ? <span className="chip ml-auto bg-emerald-500/10 text-emerald-600">{txt}</span> : null;
}
