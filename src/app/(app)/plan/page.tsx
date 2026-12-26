import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { examDateFor } from "@/lib/queries";
import { PHASES } from "@/lib/plan";
import { PageHeader } from "@/components/ui";
import { daysBetween, startOfIstDay, fmtDate } from "@/lib/utils";
import { weekReport } from "@/lib/plan-server";
import { PlanView, PlanSetup } from "./PlanClient";

export const metadata = { title: "Study Planner" };

export default async function PlanPage() {
  const user = await requireUser();
  const [plan, chapters, exam] = await Promise.all([
    db.studyPlan.findFirst({ where: { userId: user.id, active: true }, include: { tasks: { orderBy: [{ day: "asc" }, { id: "asc" }], include: { chapter: { select: { slug: true } } } } } }),
    db.chapter.findMany({ where: { publishStatus: "PUBLISHED" }, orderBy: [{ subject: { order: "asc" } }, { order: "asc" }], select: { id: true, name: true, subject: { select: { slug: true } } } }),
    examDateFor(user.id),
  ]);
  const daysLeft = daysBetween(startOfIstDay(), exam.date);
  const setup = (
    <PlanSetup
      chapters={chapters.map((c) => ({ id: c.id, name: c.name, subject: c.subject.slug }))}
      initialHours={exam.profile?.dailyHours ?? 6}
      initialCompleted={exam.profile?.completedChapterIds ?? []}
      hasPlan={!!plan}
      daysLeft={daysLeft}
      goals={{ targetExam: exam.profile?.targetExam ?? "BOTH", prepLevel: exam.profile?.prepLevel ?? "INTERMEDIATE", main: exam.profile?.targetMainScore?.toString() ?? "", advanced: exam.profile?.targetAdvancedScore?.toString() ?? "", weak: exam.profile?.weakSubjects ?? [], strong: exam.profile?.strongSubjects ?? [] }}
    />
  );
  return (
    <div>
      <PageHeader title="Study Planner"
        subtitle={`Your exam is on ${fmtDate(exam.date)}, ${daysLeft} days away.`} />
      {plan ? (
        <PlanView
          phases={PHASES}
          today={daysBetween(startOfIstDay(plan.startDate), startOfIstDay()) + 1}
          startDate={plan.startDate.toISOString()}
          dailyHours={plan.dailyHours}
          tasks={plan.tasks.map((t) => ({ id: t.id, day: t.day, phase: t.phase, kind: t.kind, title: t.title, detail: t.detail, minutes: t.minutes, questionTarget: t.questionTarget, completed: !!t.completedAt, rescheduledFrom: t.rescheduledFrom, chapterSlug: t.chapter?.slug ?? null }))}
          setup={setup}
          auto={!!(plan.basis as { auto?: boolean } | null)?.auto}
          report={await weekReport(user.id)}
        />
      ) : setup}
    </div>
  );
}
