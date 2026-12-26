import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { inTest } from "@/lib/community";
import { formulaLevel } from "@/lib/formula-mastery";

const pick = <T,>(a: T[], n: number) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b.slice(0, n); };
const quietly = async (id: string) => { if (await inTest(id)) throw new HttpError(409, "You have a test in progress. Finish or submit it first."); };

/** A recall round: the name is shown and the student picks the expression. The weakest formulas come first. */
export const GET = handler(async (req) => {
  const user = await apiUser(), p = new URL(req.url).searchParams, subject = p.get("subject"), chapter = p.get("chapter");
  await quietly(user.id);
  const all = await db.formula.findMany({ where: { publishStatus: "PUBLISHED" }, select: { slug: true, name: true, expression: true, whenToUse: true, chapter: { select: { slug: true, name: true, subject: { select: { slug: true } } } } } });
  const mine = new Map((await db.formulaMastery.findMany({ where: { userId: user.id } })).map((m) => [m.formulaSlug, m]));
  const scope = all.filter((f) => (!subject || f.chapter.subject.slug === subject) && (!chapter || f.chapter.slug === chapter));
  const list = pick(scope, scope.length).sort((a, b) => (mine.get(a.slug)?.run ?? -1) - (mine.get(b.slug)?.run ?? -1)).slice(0, 10);
  return { items: list.map((f) => { const near = all.filter((x) => x.slug !== f.slug && x.expression !== f.expression), same = near.filter((x) => x.chapter.subject.slug === f.chapter.subject.slug); return { slug: f.slug, name: f.name, chapter: f.chapter.name, choices: pick([f.expression, ...pick(same.length >= 3 ? same : near, 3).map((x) => x.expression)], 4) }; }) };
});

export const POST = handler(async (req) => {
  const user = await apiUser(), { slug, choice } = await body(req, z.object({ slug: z.string().max(120), choice: z.string().max(2000) }));
  await quietly(user.id);
  const f = await db.formula.findFirst({ where: { slug, publishStatus: "PUBLISHED" }, select: { slug: true, expression: true, whenToUse: true, whenNotToUse: true } });
  if (!f) throw new HttpError(404, "Formula not found.");
  const right = choice === f.expression, key = { userId_formulaSlug: { userId: user.id, formulaSlug: slug } };
  const m = await db.formulaMastery.upsert({ where: key, create: { userId: user.id, formulaSlug: slug, right: right ? 1 : 0, total: 1, run: right ? 1 : 0 }, update: { total: { increment: 1 }, ...(right ? { right: { increment: 1 }, run: { increment: 1 } } : { run: 0 }) } });
  return { right, expression: f.expression, whenToUse: f.whenToUse, whenNotToUse: f.whenNotToUse, level: formulaLevel(m) };
});
