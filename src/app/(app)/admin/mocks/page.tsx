import Link from "next/link";
import { Children, type ReactNode } from "react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/config";
import { Card, PageHeader } from "@/components/ui";
import { StatusControl } from "../StatusControl";
import { ensureTimetable, SCHEDULED } from "@/lib/timetable";
import { stateOf, when } from "@/lib/timetable-plan";
import { MockBuilder, DeleteMock } from "./MockBuilder";

export const metadata = { title: "Admin · Mock exams" };

function Group({ title, note, more, children }: { title: string; note: string; more?: string; children: ReactNode }) {
  return (
    <Card>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2"><div><h2 className="h2">{title}</h2><p className="muted text-sm">{note}</p></div>{more && <Link href="/admin/timetable" className="link text-sm">{more}</Link>}</div>
      {Children.count(children) ? <ul className="divide-y divide-[var(--border)]">{children}</ul> : <p className="muted text-sm">None yet.</p>}
    </Card>
  );
}

export default async function AdminMocks() {
  await requireUser("ADMIN");
  await ensureTimetable();
  const now = new Date();
  const [papers, mocks, settings, bank, chapters] = await Promise.all([
    db.mockExam.findMany({ where: SCHEDULED, include: { _count: { select: { items: true, attempts: true } } }, orderBy: [{ opensAt: "asc" }, { id: "asc" }] }),
    db.mockExam.findMany({ where: { ownerId: null, NOT: SCHEDULED }, include: { _count: { select: { items: true, attempts: true } } }, orderBy: { createdAt: "desc" } }),
    getSettings(),
    db.question.groupBy({ by: ["type"], where: { publishStatus: "PUBLISHED" }, _count: true }),
    db.chapter.findMany({ orderBy: [{ subject: { order: "asc" } }, { order: "asc" }], select: { slug: true, name: true } }),
  ]);
  type Mock = (typeof mocks)[number];
  const counts = { DPP: papers.filter((p) => p.series === "DPP").length, WEEKLY: papers.filter((p) => p.series === "WEEKLY").length };
  const next = (series: string, n: number) => papers.filter((p) => p.series === series && p.closesAt! > now).slice(0, n);
  const auto = (m: Mock) => m.series === "DAILY" || m.series === "SUBJECT";
  // JEE Main first, then JEE Advanced, each in number order
  const byName = (a: Mock, b: Mock) => (a.paper === b.paper ? a.title.localeCompare(b.title, "en", { numeric: true }) : a.paper === "ADVANCED" ? 1 : -1);
  const weekly = mocks.filter((m) => m.series === "WEEKLY"), daily = mocks.filter(auto), full = mocks.filter((m) => m.series !== "WEEKLY" && !auto(m)).sort(byName);
  const facts = (m: Mock) => `${m._count.items} questions, ${m.durationMin} minutes, ${m._count.attempts} ${m._count.attempts === 1 ? "attempt" : "attempts"}${m.ranked ? ", ranked" : ""}`;
  const row = (m: Mock) => (
    <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1 basis-52"><div className="font-semibold">{m.title}</div><div className="muted text-xs">{facts(m)}</div></div>
      <StatusControl model="mockExam" id={m.id} publishStatus={m.publishStatus} reviewStatus={m.reviewStatus} compact />
      <DeleteMock id={m.id} />
    </li>
  );
  const planned = (m: Mock) => { const state = stateOf(m, now); return (
    <li key={m.id} className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1 basis-52"><div className="font-semibold">{m.title}</div><div className="muted text-xs">{m._count.items ? facts(m) : `${m.durationMin} minutes, questions chosen two weeks before`}</div></div>
      <span className="muted text-xs">{state === "HOLD" ? "On hold" : state === "OPEN" ? `Open until ${when(m.closesAt!)}` : `Opens ${when(m.opensAt!)}`}</span>
      <Link href={`/papers/${m.id}`} className="btn-ghost !px-3 !py-1.5 text-xs">View paper</Link>
    </li>
  ); };
  return (
    <div>
      <PageHeader title="Mock exams" subtitle={`Published bank: ${bank.map((b) => `${b._count} ${({ MCQ: "single correct", MULTIPLE: "multiple correct", NUMERICAL: "numerical", MATCH: "matching" } as const)[b.type]}`).join(", ") || "empty"}. Student-built chapter tests are not listed here.`} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Group title="DPPs" note="Two every Tuesday, Thursday and Saturday" more={`All ${counts.DPP} DPPs`}>{next("DPP", 6).map(planned)}</Group>
          <Group title="Weekly tests" note="Every Sunday at 6 pm" more={`All ${counts.WEEKLY} weekly tests`}>{[...weekly.map(row), ...next("WEEKLY", 5).map(planned)]}</Group>
          <Group title="Full mock tests" note="Whole papers in the JEE Main and JEE Advanced patterns">{full.map(row)}</Group>
          {daily.length > 0 && <Group title="Daily and subject tests" note="Made automatically every day">{daily.map(row)}</Group>}
        </div>
        <Card><h2 className="h2 mb-3">Assemble a mock</h2><MockBuilder pattern={settings.examPattern} advanced={settings.advancedPattern} advanced2={settings.advancedPattern2} chapters={chapters} /></Card>
      </div>
    </div>
  );
}
