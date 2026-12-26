import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { LinkedText } from "@/components/LinkedText";
import { Card, Empty, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Announcements" };

/** Every announcement, also those that have left the home page. Only an admin removing one takes it away. */
export default async function AnnouncementsPage() {
  await requireUser();
  const rows = await db.announcement.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Announcements" subtitle="Everything the JEE EDGE 100 team has posted, newest first." />
      {rows.length === 0 ? <Empty title="No announcements yet">News from the team will be kept here.</Empty> : (
        <ul className="space-y-4">{rows.map((a) => <li key={a.id} id={a.id} className="scroll-mt-24"><Card><p className="muted text-xs">{fmtDate(a.createdAt)}</p><h2 className="h2 mt-1 break-words">{a.title}</h2>{a.body && <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed"><LinkedText text={a.body} /></p>}</Card></li>)}</ul>
      )}
    </div>
  );
}
