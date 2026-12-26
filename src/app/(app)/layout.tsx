import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { refreshNotes } from "@/lib/notify";
import { autoAdjust } from "@/lib/plan-server";
import { OfflineSync } from "@/components/OfflineSync";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  // reminders and plan changes are worked out on a visit, so no scheduled job is needed; a failure here must not block the page
  if (user.role === "STUDENT") await Promise.all([refreshNotes(user.id), autoAdjust(user.id)]).catch((e) => console.error("visit refresh", (e as Error).message));
  return <AppShell user={{ name: user.name, email: user.email, role: user.role }}>{children}<OfflineSync userId={user.id} /></AppShell>;
}
