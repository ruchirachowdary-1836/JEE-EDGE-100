import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { examDateFor } from "@/lib/queries";
import { PageHeader } from "@/components/ui";
import { SettingsForms } from "./SettingsForms";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const { date, profile, settings } = await examDateFor(user.id);
  const details = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { phone: true, className: true, school: true, city: true, state: true } });
  const iso = new Date(date.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);
  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" subtitle="Your exam date drives the countdown and your study plan." />
      <SettingsForms
        name={user.name}
        email={user.email}
        details={details}
        examDate={iso}
        presets={settings.examDates}
        dailyHours={profile?.dailyHours ?? 6}
        dailyQuestionTarget={profile?.dailyQuestionTarget ?? 60}
        reviewDays={profile?.reviewDays ?? []}
        defaultDays={settings.srs.mistakeReviewDays}
        onBoards={profile?.onBoards ?? true}
        goals={{ targetExam: profile?.targetExam ?? "BOTH", prepLevel: profile?.prepLevel ?? "INTERMEDIATE", advancedDate: profile?.advancedDate ? new Date(profile.advancedDate.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10) : "", main: profile?.targetMainScore?.toString() ?? "", advanced: profile?.targetAdvancedScore?.toString() ?? "" }}
      />
    </div>
  );
}
