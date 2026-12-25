import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { EVENT_LABEL } from "@/lib/proctor";
import { Card, PageHeader } from "@/components/ui";
import { cn } from "@/lib/utils";
import { ReviewForm } from "./ReviewForm";

export const metadata = { title: "Admin · Attempt review" };
const time = (d: Date) => d.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "medium", timeZone: "Asia/Kolkata" });

export default async function AttemptReview({ params }: { params: { id: string } }) {
  await requireUser("ADMIN");
  const a = await db.mockAttempt.findUnique({ where: { id: params.id }, include: { user: { select: { id: true, name: true } }, mockExam: { select: { title: true, ranked: true } }, events: { orderBy: { createdAt: "asc" } }, snapshots: { where: { expiresAt: { gt: new Date() } }, orderBy: { takenAt: "asc" }, select: { id: true, takenAt: true } } } });
  if (!a || a.mode !== "PROCTORED") notFound();
  const consent = a.consent as { pictures?: boolean; browser?: string } | null;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Camera-checked attempt" title={a.mockExam.title} subtitle={<><Link href={`/admin/students/app/${a.user.id}`} className="link">{a.user.name}</Link>, started {time(a.startedAt)}{a.submittedAt && `, submitted ${time(a.submittedAt)}`}</>} actions={<Link href="/admin/proctoring" className="btn-ghost">All attempts</Link>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="h2 mb-3">What was recorded</h2>
          <ol className="space-y-2 text-sm">{a.events.map((e) => <li key={e.id} className="flex flex-wrap justify-between gap-2 border-b border-[var(--border)] pb-2 last:border-0"><span className={cn(e.warning && "font-semibold")}>{EVENT_LABEL[e.kind] ?? e.kind}{e.warning && <span className="chip ml-2 bg-amber-500/15 text-amber-700 dark:text-amber-300">warning</span>}</span><time className="muted">{time(e.createdAt)}</time></li>)}</ol>
          {a.snapshots.length > 0 && <><h2 className="h2 mb-3 mt-6">Pictures</h2><div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{a.snapshots.map((s) => (
            // eslint-disable-next-line @next/next/no-img-element
            <figure key={s.id}><img src={`/api/admin/proctor/snapshot/${s.id}`} alt="Camera picture during the test" className="w-full rounded-lg" loading="lazy" /><figcaption className="muted mt-1 text-xs">{time(s.takenAt)}</figcaption></figure>
          ))}</div></>}
        </Card>
        <div className="space-y-6">
          <Card><h2 className="h2 mb-2">Agreement</h2><p className="text-sm">The student agreed to the camera check {a.consentAt && `on ${time(a.consentAt)}`}. Saved pictures: {consent?.pictures ? "agreed" : "not agreed"}.</p><p className="muted mt-2 break-words text-xs">{consent?.browser}</p></Card>
          <Card><h2 className="h2 mb-2">Decision</h2>{a.flagReason && <p className="muted mb-3 text-sm">Flagged: {a.flagReason}.</p>}<ReviewForm attemptId={a.id} result={a.reviewResult} note={a.reviewNote ?? ""} ranked={a.mockExam.ranked} /></Card>
        </div>
      </div>
    </div>
  );
}
