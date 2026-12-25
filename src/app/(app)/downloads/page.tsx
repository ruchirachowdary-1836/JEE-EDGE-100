import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { Downloads } from "./Downloads";

export const metadata = { title: "Offline study" };

export default async function DownloadsPage() {
  const user = await requireUser();
  const subjects = await db.subject.findMany({ orderBy: { order: "asc" }, select: { slug: true, name: true, chapters: { where: { publishStatus: "PUBLISHED" }, orderBy: { order: "asc" }, select: { slug: true, name: true } } } });
  return <div><PageHeader title="Offline study" subtitle="Save chapters on this device and study them without internet. Answers you give offline are added to your account when you are back online." actions={<a href="/offline" className="btn-primary">Open saved chapters</a>} /><Downloads userId={user.id} subjects={subjects} /></div>;
}
