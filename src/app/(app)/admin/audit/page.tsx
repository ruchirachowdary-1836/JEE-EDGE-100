import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, Empty, PageHeader } from "@/components/ui";
import { istStamp } from "@/lib/csv";

export const metadata = { title: "Admin · Activity log" };

export default async function AuditPage({ searchParams: s }: { searchParams: { q?: string; page?: string } }) {
  await requireUser("ADMIN");
  const page = Math.max(1, Math.min(10_000, Number(s.page) || 1)), q = s.q?.trim().slice(0, 80) ?? "";
  const like = { contains: q, mode: "insensitive" as const };
  const rows = await db.auditLog.findMany({ where: q ? { OR: [{ actor: like }, { action: like }, { target: like }, { detail: like }] } : {}, orderBy: { createdAt: "desc" }, skip: (page - 1) * 50, take: 51 });
  const href = (p: number) => `/admin/audit?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;
  return (
    <div>
      <PageHeader title="Activity log" subtitle="What administrators changed, newest first. Entries cannot be edited or removed here." />
      <form className="mb-4 flex gap-2"><input className="input" name="q" defaultValue={q} placeholder="Search by person, action or item" aria-label="Search the log" /><button className="btn-ghost">Search</button></form>
      {rows.length === 0 ? <Empty title="Nothing recorded yet" /> : <Card className="overflow-x-auto !p-0"><table className="w-full min-w-[680px] text-sm"><thead><tr className="muted border-b border-[var(--border)] text-left text-xs"><th className="p-3">When (IST)</th><th className="p-3">Who</th><th className="p-3">Action</th><th className="p-3">Item</th><th className="p-3">Details</th></tr></thead><tbody>{rows.slice(0, 50).map((r) => <tr key={r.id} className="border-b border-[var(--border)] align-top last:border-0"><td className="whitespace-nowrap p-3">{istStamp(r.createdAt)}</td><td className="p-3">{r.actor}</td><td className="p-3 font-mono text-xs">{r.action}</td><td className="max-w-[200px] break-words p-3 font-mono text-xs">{r.target}</td><td className="max-w-[320px] break-words p-3">{r.detail}</td></tr>)}</tbody></table></Card>}
      <div className="mt-4 flex justify-between">{page > 1 ? <Link className="btn-ghost" href={href(page - 1)}>Newer</Link> : <span />}{rows.length > 50 && <Link className="btn-ghost" href={href(page + 1)}>Older</Link>}</div>
    </div>
  );
}
