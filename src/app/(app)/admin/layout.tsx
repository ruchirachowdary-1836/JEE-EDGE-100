import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { SAMPLE_PREFIX } from "@/lib/sample";
import { AdminNav } from "./AdminNav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireUser("ADMIN");
  const sample = await db.siteStudent.findFirst({ where: { id: { startsWith: SAMPLE_PREFIX } }, select: { id: true } });
  return (
    <div>
      {sample && <p className="mb-3 text-xs font-medium text-amber-600 dark:text-amber-400">Records tagged “Sample” are invented students and marks, for demonstration only.</p>}
      <AdminNav />
      {children}
    </div>
  );
}
