import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, Empty, PageHeader } from "@/components/ui";
import { LinkedText } from "@/components/LinkedText";
import { fmtDate } from "@/lib/utils";
import { AnnounceForm, RemoveAnnouncement } from "./AnnounceForm";

export const metadata = { title: "Admin · Announcements" };

export default async function AnnouncementsPage() {
  await requireUser("ADMIN");
  const rows = await db.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  return (
    <div className="space-y-5">
      <PageHeader title="Announcements" subtitle="Shown at the top of every student's home page for the time you choose. They stay in the student Announcements section until you remove them." />
      <AnnounceForm />
      {rows.length === 0 ? <Empty title="No announcements yet" /> : rows.map((a) => <Card key={a.id}><p className="font-semibold">{a.title}</p><p className="mt-1 whitespace-pre-wrap break-words text-sm"><LinkedText text={a.body} /></p><p className="muted mt-2 text-xs">{fmtDate(a.createdAt)} · {!a.expiresAt ? "no end date" : a.expiresAt < new Date() ? "no longer on the home page" : `on the home page until ${fmtDate(a.expiresAt)}`}</p><RemoveAnnouncement id={a.id} /></Card>)}
    </div>
  );
}
