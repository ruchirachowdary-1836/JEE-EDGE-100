import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { focusView, loadTimer, settle } from "@/lib/focus-server";
import { PageHeader } from "@/components/ui";
import { FocusRoom } from "./FocusRoom";

export const metadata = { title: "Focus Timer" };

export default async function FocusPage() {
  const user = await requireUser();
  const [{ timer }, profile] = await Promise.all([settle(await loadTimer(user.id)), db.studentProfile.findUnique({ where: { userId: user.id }, select: { dailyHours: true } })]);
  return (
    <div>
      <PageHeader title="Focus Timer" subtitle="One task, one session. The countdown carries on if you close the page, and finished sessions count towards your streak." />
      <FocusRoom initial={await focusView(timer)} goalMin={Math.round((profile?.dailyHours ?? 6) * 60)} />
    </div>
  );
}
