"use client";

import { DownloadMarksheet } from "@/components/DownloadMarksheet";
import { toReport, type QMeta } from "@site/lib/score";
import { loadStudent } from "@site/lib/student";
import type { TestRec } from "@site/lib/progress";

export function MarksheetButton({ rec, meta, className, label }: { rec: TestRec; meta: Map<string, QMeta>; className?: string; label?: string }) {
  return <DownloadMarksheet className={className} label={label} report={() => { const s = loadStudent(); return toReport(rec, meta, { name: s.name, ...s.details }); }} />;
}
