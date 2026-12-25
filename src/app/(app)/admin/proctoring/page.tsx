import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Empty, PageHeader, Tabs } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Admin · Camera-checked attempts" };

export default async function Proctoring({ searchParams }: { searchParams: { show?: string } }) {
  await requireUser("ADMIN");
  const show = searchParams.show === "all" ? "all" : "flagged";
  await db.proctorSnapshot.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  const rows = await db.mockAttempt.findMany({
    where: { mode: "PROCTORED", ...(show === "flagged" ? { flaggedAt: { not: null }, reviewResult: null } : {}) }, orderBy: { startedAt: "desc" }, take: 100,
    include: { user: { select: { name: true } }, mockExam: { select: { title: true } }, events: { where: { warning: true }, select: { id: true } }, _count: { select: { snapshots: true } } },
  });
  return (
    <div>
      <PageHeader title="Camera-checked attempts" subtitle="Browser and camera checks make mistakes. Read the whole log before you decide, and talk to the student if you are unsure." />
      <Tabs active={show} tabs={[{ key: "flagged", href: "/admin/proctoring", label: "To review" }, { key: "all", href: "/admin/proctoring?show=all", label: "All attempts" }]} />
      {rows.length === 0 ? <Empty title={show === "flagged" ? "Nothing to review" : "No camera-checked attempts yet"} /> : (
        <div className="card overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
          <thead><tr className="muted border-b border-[var(--border)] text-left text-xs"><th className="p-3">Student</th><th className="p-3">Test</th><th className="p-3">Started</th><th className="p-3">Warnings</th><th className="p-3">Pictures</th><th className="p-3">Review</th></tr></thead>
          <tbody>{rows.map((a) => <tr key={a.id} className="border-b border-[var(--border)] last:border-0"><td className="p-3 font-semibold"><Link href={`/admin/proctoring/${a.id}`} className="link">{a.user.name}</Link></td><td className="p-3">{a.mockExam.title}</td><td className="muted p-3">{fmtDate(a.startedAt)}</td><td className="p-3">{a.events.length}</td><td className="p-3">{a._count.snapshots}</td><td className="p-3">{a.reviewResult === "CLEARED" ? "Cleared" : a.reviewResult === "UPHELD" ? "Removed from ranking" : a.flaggedAt ? "Waiting" : "Not needed"}</td></tr>)}</tbody>
        </table></div>
      )}
    </div>
  );
}
