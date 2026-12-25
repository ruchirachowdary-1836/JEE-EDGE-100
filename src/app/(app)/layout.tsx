import { requireUser } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { OfflineSync } from "@/components/OfflineSync";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return <AppShell user={{ name: user.name, email: user.email, role: user.role }}>{children}<OfflineSync userId={user.id} /></AppShell>;
}
