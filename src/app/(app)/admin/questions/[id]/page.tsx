import { requireUser } from "@/lib/auth";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { QuestionEditor, type QForm } from "./QuestionEditor";
import { CheckWithAI, Versions } from "./Versions";
import { blockers, warnings } from "@/lib/question-checks";
import { fmtDate } from "@/lib/utils";

export default async function QuestionAdmin({ params }: { params: { id: string } }) {
  await requireUser("ADMIN");
  const isNew = params.id === "new";
  const q = isNew ? null : await db.question.findUnique({ where: { id: params.id }, include: { options: { orderBy: { order: "asc" } }, chapter: true, topic: true, passage: true } });
  if (!isNew && !q) notFound();
  const chapters = await db.chapter.findMany({ orderBy: [{ subject: { order: "asc" } }, { order: "asc" }], select: { slug: true, name: true, topics: { select: { slug: true, name: true }, orderBy: { order: "asc" } } } });
  const versions = q ? await db.questionVersion.findMany({ where: { questionId: q.id }, orderBy: { version: "desc" }, take: 30 }) : [];
  const bad = q ? blockers(q) : [], soft = q ? warnings(q) : [];
  const initial: QForm = q
    ? {
        id: q.id, exam: q.exam ?? "", passageTitle: q.passage?.title ?? "", passageBody: q.passage?.body ?? "", source: q.source, type: q.type, chapterSlug: q.chapter.slug, topicSlug: q.topic?.slug ?? "", level: q.level ?? 1, difficulty: q.difficulty, statement: q.statement,
        options: q.options.map((o) => ({ text: o.text, isCorrect: o.isCorrect, explanation: o.explanation })), numericalAnswer: q.numericalAnswer?.toString() ?? "",
        numericalTolerance: q.numericalTolerance, solution: q.solution, conceptTested: q.conceptTested, formulaUsed: q.formulaUsed, whyFormula: q.whyFormula, altMethod: q.altMethod ?? "",
        commonMistakes: q.commonMistakes, approxTimeSec: q.approxTimeSec, pyqYear: q.pyqYear?.toString() ?? "", pyqSession: q.pyqSession ?? "", pyqShift: q.pyqShift ?? "",
        pyqDate: q.pyqDate ? new Date(q.pyqDate.getTime() + 5.5 * 3600_000).toISOString().slice(0, 10) : "", sourceAttribution: q.sourceAttribution ?? "",
        matchLeft: ((q.matchLists as { left?: string[] } | null)?.left ?? []).join("\n"), matchRight: ((q.matchLists as { right?: string[] } | null)?.right ?? []).join("\n"),
      }
    : {
        exam: "", passageTitle: "", passageBody: "", source: "PRACTICE", type: "MCQ", chapterSlug: chapters[0]?.slug ?? "", topicSlug: "", level: 1, difficulty: "MEDIUM", statement: "",
        options: [0, 1, 2, 3].map((i) => ({ text: "", isCorrect: i === 0, explanation: "" })), numericalAnswer: "", numericalTolerance: 0.01, solution: "", conceptTested: "",
        formulaUsed: "", whyFormula: "", altMethod: "", commonMistakes: "", approxTimeSec: 120, pyqYear: "", pyqSession: "", pyqShift: "", pyqDate: "", sourceAttribution: "",
      };
  return (
    <div>
      <PageHeader title={isNew ? "New question" : "Edit question"} subtitle="New and edited questions are saved as draft / pending review. Publish from the list once verified." />
      {q?.reviewNote && <p className="mb-4 rounded-xl border-l-4 border-amber-500 bg-amber-500/5 p-3 text-sm">{q.reviewNote}</p>}
      {bad.length + soft.length > 0 && <ul className="mb-4 space-y-1 rounded-xl bg-[var(--surface-2)] p-3 text-sm">{bad.map((x) => <li key={x} className="text-rose-500">{x}</li>)}{soft.map((x) => <li key={x}>{x}</li>)}</ul>}
      <QuestionEditor key={q?.version ?? 0} initial={initial} chapters={chapters} />
      {q && <div className="mt-6 grid gap-4 lg:grid-cols-2"><CheckWithAI id={q.id} /><Versions current={q.version} rows={versions.map((v) => ({ id: v.id, version: v.version, by: v.editedBy, at: fmtDate(v.createdAt), data: v.data as { statement: string } }))} /></div>}
    </div>
  );
}
