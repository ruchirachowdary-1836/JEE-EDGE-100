import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiState } from "@/lib/ai";
import { Empty, PageHeader } from "@/components/ui";
import { DraftForm } from "./DraftForm";

export const metadata = { title: "Admin · Draft questions" };

export default async function DraftPage() {
  const user = await requireUser("ADMIN");
  const [ai, chapters] = await Promise.all([aiState(user.id), db.chapter.findMany({ orderBy: [{ subject: { order: "asc" } }, { order: "asc" }], select: { slug: true, name: true, topics: { orderBy: { order: "asc" }, select: { slug: true, name: true } } } })]);
  return (
    <div>
      <PageHeader title="Draft questions with AI" subtitle="Drafts are never shown to students. Solve each one yourself, correct it, then publish it." />
      {ai.on ? <DraftForm chapters={chapters} left={Math.max(0, ai.limit - ai.used)} /> : <Empty title={ai.reason === "key" ? "AI is not set up yet" : "AI is switched off"}>{ai.reason === "key" ? "Add ANTHROPIC_API_KEY to the server's environment settings to use this." : "Turn it on under Exam configuration."}</Empty>}
    </div>
  );
}
