import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { QUESTION_PUBLIC_SELECT } from "@/lib/questions";
import { Card, Empty, PageHeader, SubjectChip } from "@/components/ui";
import { Rich } from "@/components/Rich";
import { GYM_LEVELS } from "@/lib/levels";
import { SUBJECT_META } from "@/lib/utils";

export const metadata = { title: "Question Search" };
const PAGE = 20;
const TYPES = [["MCQ", "Single correct"], ["NUMERICAL", "Numerical answer"], ["MULTIPLE", "Multiple correct"], ["MATCH", "Match the lists"]];

export default async function Bank({ searchParams: s }: { searchParams: Record<string, string | undefined> }) {
  const user = await requireUser();
  const page = Math.max(1, Math.floor(Number(s.page)) || 1), text = (s.text ?? "").trim().slice(0, 100);
  const has = (v?: string) => ({ contains: v, mode: "insensitive" as const });
  const where: Prisma.QuestionWhereInput = { publishStatus: "PUBLISHED", reserved: false };
  if (s.subject && SUBJECT_META[s.subject]) where.subject = { slug: s.subject };
  if (s.chapter) where.chapter = { slug: s.chapter };
  if (TYPES.some(([t]) => t === s.type)) where.type = s.type as Prisma.QuestionWhereInput["type"];
  if (["EASY", "MEDIUM", "HARD"].includes(s.difficulty ?? "")) where.difficulty = s.difficulty as Prisma.QuestionWhereInput["difficulty"];
  if (/^[1-5]$/.test(s.level ?? "")) where.level = Number(s.level);
  if (s.source === "PYQ") where.source = "PYQ";
  if (s.status === "new") where.attempts = { none: { userId: user.id } };
  if (s.status === "wrong") where.mistakes = { some: { userId: user.id, resolved: false } };
  // every word must appear in the statement, the concept, the formula, the topic or the chapter
  if (text) where.AND = text.split(/\s+/).slice(0, 6).map((w) => ({ OR: [{ statement: has(w) }, { conceptTested: has(w) }, { formulaUsed: has(w) }, { topic: { name: has(w) } }, { chapter: { name: has(w) } }] }));
  const [total, list, chapters] = await Promise.all([
    db.question.count({ where }),
    db.question.findMany({ where, select: { ...QUESTION_PUBLIC_SELECT, attempts: { where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 1, select: { isCorrect: true } } }, orderBy: [{ subject: { order: "asc" } }, { chapter: { order: "asc" } }, { level: "asc" }, { id: "asc" }], skip: (page - 1) * PAGE, take: PAGE }),
    db.chapter.findMany({ where: { publishStatus: "PUBLISHED" }, orderBy: [{ subject: { order: "asc" } }, { order: "asc" }], select: { slug: true, name: true, subject: { select: { name: true } } } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const sel = (name: string, label: string, opts: string[][]) => <div className="min-w-0"><label className="label" htmlFor={`bk-${name}`}>{label}</label><select id={`bk-${name}`} name={name} defaultValue={s[name] ?? ""} className="input"><option value="">Any</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>;
  const go = (p: number) => ({ pathname: "/bank", query: { ...Object.fromEntries(Object.entries(s).filter(([, v]) => v)), page: p } });
  return (
    <div>
      <PageHeader title="Question Search" subtitle="Find a question by its idea, formula, type or level." />
      <form className="card card-pad mb-6 space-y-3" action="/bank">
        <div className="flex gap-2"><input name="text" defaultValue={text} className="input" placeholder="For example: friction incline, Nernst, definite integral" aria-label="Search words" maxLength={100} /><button className="btn-primary">Search</button></div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {sel("subject", "Subject", Object.entries(SUBJECT_META).map(([k, v]) => [k, v.name]))}
          {sel("chapter", "Chapter", chapters.map((c) => [c.slug, c.name]))}
          {sel("type", "Type", TYPES)}
          {sel("level", "Level", GYM_LEVELS.map((l) => [String(l.level), `${l.level}. ${l.name}`]))}
          {sel("difficulty", "Difficulty", [["EASY", "Easy"], ["MEDIUM", "Medium"], ["HARD", "Hard"]])}
          {sel("status", "Your status", [["new", "Not tried"], ["wrong", "Got wrong"]])}
        </div>
      </form>
      <p className="muted mb-3 text-sm" role="status">{total} {total === 1 ? "question" : "questions"} found</p>
      {list.length ? <ul className="space-y-3">{list.map((q) => <li key={q.id}><Card className="card-lift relative">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs"><SubjectChip slug={q.subject.slug} /><span className="muted">{q.topic?.name ?? q.chapter.name}</span><span className="chip bg-[var(--surface-2)]">{TYPES.find(([t]) => t === q.type)?.[1] ?? q.type}</span>{q.level && <span className="chip bg-[var(--surface-2)]">Level {q.level}</span>}{q.attempts[0] && <span className={q.attempts[0].isCorrect ? "font-semibold text-emerald-600 dark:text-emerald-400" : "font-semibold text-rose-600 dark:text-rose-400"}>{q.attempts[0].isCorrect ? "Solved" : "Got wrong"}</span>}</div>
        <Rich text={q.statement} className="text-sm" />
        <Link href={`/q/${q.id}`} className="link mt-3 inline-block text-sm after:absolute after:inset-0">Solve it</Link>
      </Card></li>)}</ul> : <Empty title="No questions match" action={<Link href="/bank" className="btn-ghost">Clear the search</Link>}>Try fewer words or remove a filter.</Empty>}
      {pages > 1 && <div className="mt-6 flex items-center justify-between text-sm"><span className="muted">Page {Math.min(page, pages)} of {pages}</span><span className="flex gap-2">{page > 1 && <Link className="btn-ghost" href={go(page - 1)}>Previous</Link>}{page < pages && <Link className="btn-ghost" href={go(page + 1)}>Next</Link>}</span></div>}
    </div>
  );
}
