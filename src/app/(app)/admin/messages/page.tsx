import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, Empty, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import { MessageActions } from "./MessageActions";

export const metadata = { title: "Admin · Messages" };

export default async function AdminMessages() {
  await requireUser("ADMIN");
  const rows = await db.contactMessage.findMany({ orderBy: [{ handledAt: { sort: "asc", nulls: "first" } }, { createdAt: "desc" }], take: 200 });
  return (
    <div>
      <PageHeader title="Messages" subtitle="Sent through the contact form. Reply from your own email." />
      {rows.length === 0 ? <Empty title="No messages yet" /> : <div className="space-y-4">{rows.map((m) => (
        <Card key={m.id} className={m.handledAt ? "opacity-70" : ""}>
          <div className="flex flex-wrap justify-between gap-2 text-sm"><span><strong>{m.name}</strong> <a className="link" href={`mailto:${encodeURIComponent(m.email)}`}>{m.email}</a></span><span className="muted">{fmtDate(m.createdAt)}{m.handledAt ? " · handled" : ""}</span></div>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm">{m.message}</p>
          <MessageActions id={m.id} handled={!!m.handledAt} />
        </Card>
      ))}</div>}
    </div>
  );
}
