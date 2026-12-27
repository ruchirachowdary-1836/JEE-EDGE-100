import Link from "next/link";
import { db } from "@/lib/db";
import { Card } from "@/components/ui";

/** How often each chapter came up, counted only from past questions that are in the bank and sorted by chapter. Hidden until there are some. */
export async function ChapterTrend() {
  const rows = await db.question.groupBy({ by: ["chapterId", "pyqYear"], where: { source: "PYQ", publishStatus: "PUBLISHED", reserved: false, pyqYear: { not: null } }, _count: true });
  if (!rows.length) return null;
  const chapters = await db.chapter.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.chapterId))] } }, select: { id: true, slug: true, name: true } });
  const years = [...new Set(rows.map((r) => r.pyqYear!))].sort((a, b) => b - a).slice(0, 8), total = rows.reduce((a, r) => a + r._count, 0);
  const table = chapters.map((c) => { const mine = rows.filter((r) => r.chapterId === c.id); return { ...c, all: mine.reduce((a, r) => a + r._count, 0), by: years.map((y) => mine.find((r) => r.pyqYear === y)?._count ?? 0) }; }).sort((a, b) => b.all - a.all).slice(0, 20);
  const top = Math.max(1, ...table.flatMap((t) => t.by));
  return (
    <Card className="mb-8 overflow-x-auto">
      <h2 className="h2">Which chapters came up</h2><p className="muted mb-3 text-sm">Counted from the {total} past {total === 1 ? "question" : "questions"} sorted by chapter so far, not from every paper.</p>
      <table className="w-full min-w-[520px] text-sm"><thead><tr className="muted text-xs"><th className="p-2 text-left">Chapter</th>{years.map((y) => <th key={y} className="p-2">{y}</th>)}<th className="p-2">All</th></tr></thead>
        <tbody>{table.map((t) => <tr key={t.id} className="border-t border-[var(--border)]"><td className="p-2"><Link className="link" href={`/pyq?chapter=${t.slug}`}>{t.name}</Link></td>{t.by.map((n, i) => <td key={years[i]} className="p-1 text-center"><span className="block rounded-md py-1" style={{ background: n ? `rgba(184,58,85,${0.12 + 0.5 * (n / top)})` : undefined }}>{n || "–"}</span></td>)}<td className="p-2 text-center font-semibold">{t.all}</td></tr>)}</tbody></table>
    </Card>
  );
}
