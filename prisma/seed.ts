/* Idempotent seed: loads the structured content library from /content into PostgreSQL.
 * Run with `npm run db:seed`. Safe to re-run — rows are upserted by slug or deterministic id. */
import { addSamples, removeSamples } from "@/lib/sample-data";
import { PrismaClient, Prisma, type QuestionType, type Difficulty } from "@prisma/client";
import bcrypt from "bcryptjs";
import { SYLLABUS } from "../content/syllabus";
import { PHYSICS_NOTES } from "../content/notes-physics";
import { CHEMISTRY_NOTES } from "../content/notes-chemistry";
import { MATHEMATICS_NOTES } from "../content/notes-mathematics";
import { PHYSICS_FORMULAS } from "../content/formulas-physics";
import { CHEMISTRY_FORMULAS, MATHEMATICS_FORMULAS } from "../content/formulas-chem-math";
import { COMPARISONS } from "../content/comparisons";
import { ANIMATIONS } from "../content/animations";
import { NAMED_REACTIONS, INORGANIC_EXCEPTIONS, CONCEPT_CARDS } from "../content/chemistry";
import { ALL_QUESTIONS } from "../content/questions";
import { MOCKS_2027 } from "../content/mocks-2027";
import { PASSAGES } from "../content/passages";
import { toSeed } from "../content/mocks-2027/format";
import { DEFAULT_SETTINGS } from "../src/lib/config";
import { pickSeeded } from "../src/lib/pick";
import type { QuestionSeed } from "../content/types";
import { syncOptions } from "../src/lib/options";
import { checkedStatus, finishSigning, library } from "./library";
import { seedPyqExams } from "./pyq-exams";

const db = new PrismaClient();

const slugify = (s: string) =>
  s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

/**
 * Applies a changed SEED_ADMIN_EMAIL or SEED_ADMIN_PASSWORD to an account that already exists. A hash of the last applied
 * pair is kept, so a password changed later on the Settings page is not undone by the next deploy.
 */
async function syncAdmin(email: string, password: string, created: boolean) {
  const key = "seedAdmin";
  const last = (await db.appConfig.findUnique({ where: { key } }))?.value as { email: string; hash: string } | undefined;
  if (last?.email === email && (await bcrypt.compare(password, last.hash))) return;
  const hash = await bcrypt.hash(password, 12);
  if (!created) {
    const user = await db.user.update({ where: { email }, data: { role: "ADMIN", passwordHash: hash } });
    await db.session.deleteMany({ where: { userId: user.id } });
    console.log("  admin login updated from SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD");
  }
  await db.appConfig.upsert({ where: { key }, create: { key, value: { email, hash } }, update: { value: { email, hash } } });
}

/** Adds the sample students once, so ones the admin deletes stay deleted. SAMPLE_STUDENTS=off removes them all. */
async function seedSamples() {
  const key = "sampleStudents";
  if (process.env.SAMPLE_STUDENTS?.trim().toLowerCase() === "off") {
    await removeSamples(db);
    await db.appConfig.deleteMany({ where: { key } });
  } else if (!(await db.appConfig.findUnique({ where: { key } }))) {
    const r = await addSamples(db);
    await db.appConfig.create({ data: { key, value: r } });
    console.log(`  added ${r.students} sample students with ${r.exams} exams`);
  }
}

async function main() {
  const { save, deleted } = await library(db);
  console.log("Seeding syllabus…");
  const subjectId: Record<string, string> = {};
  const chapterId: Record<string, string> = {};
  const chapterSubject: Record<string, string> = {};
  const topicId: Record<string, string> = {};
  const usedTopicSlugs = new Set<string>();

  for (const [si, s] of SYLLABUS.entries()) {
    const subject = await db.subject.upsert({
      where: { slug: s.slug },
      create: { slug: s.slug, name: s.name, order: si },
      update: { name: s.name, order: si },
    });
    subjectId[s.slug] = subject.id;
    for (const [ci, c] of s.chapters.entries()) {
      const { topics: _topics, ...chapterText } = c;
      const chapter = await save("chapter", c.slug, { slug: c.slug }, chapterText, { name: c.name, unit: c.unit, order: ci, planWeight: c.planWeight, summary: c.summary, subjectId: subject.id });
      chapterId[c.slug] = chapter.id;
      chapterSubject[c.slug] = s.slug;
      for (const [ti, t] of c.topics.entries()) {
        let slug = t.slug ?? slugify(t.name);
        if (usedTopicSlugs.has(slug)) slug = `${slug}-${c.slug}`;
        usedTopicSlugs.add(slug);
        const topic = await save("topic", slug, { slug }, t, { name: t.name, order: ti, subtopics: t.subtopics, beyondMain: t.beyondMain ?? [], chapterId: chapter.id });
        topicId[slug] = topic.id;
      }
    }
  }

  console.log("Seeding notes…");
  for (const n of [...PHYSICS_NOTES, ...CHEMISTRY_NOTES, ...MATHEMATICS_NOTES]) {
    const tid = topicId[n.topic];
    if (!tid) throw new Error(`Unknown topic in notes: ${n.topic}`);
    await save("note", n.topic, { topicId: tid }, n, { sections: n.sections, publishStatus: "PUBLISHED" });
  }

  console.log("Seeding formulas…");
  for (const f of [...PHYSICS_FORMULAS, ...CHEMISTRY_FORMULAS, ...MATHEMATICS_FORMULAS]) {
    const cid = chapterId[f.chapter];
    if (!cid) throw new Error(`Unknown chapter in formula ${f.slug}: ${f.chapter}`);
    const data = {
      chapterId: cid,
      topicId: f.topic ? topicId[f.topic] : null,
      name: f.name, expression: f.expression, variables: f.variables, siUnit: f.siUnit, dimensions: f.dimensions,
      origin: f.origin, interpretation: f.interpretation, whyItWorks: f.whyItWorks, whenToUse: f.whenToUse,
      whenNotToUse: f.whenNotToUse, conditions: f.conditions, assumptions: f.assumptions, specialCases: f.specialCases,
      relations: f.relations, graph: f.graph ?? null, graphKey: f.graphKey ?? null, basicExample: f.basicExample,
      jeeExample: f.jeeExample, trickyApplication: f.trickyApplication, commonMistakes: f.commonMistakes,
      shortcuts: f.shortcuts, limitations: f.limitations, publishStatus: "PUBLISHED" as const,
    };
    const formula = await save("formula", f.slug, { slug: f.slug }, f, data);
    if (formula.kept) continue;
    await db.formulaDerivationStep.deleteMany({ where: { formulaId: formula.id } });
    await db.formulaDerivationStep.createMany({
      data: f.derivation.map((d, i) => ({ formulaId: formula.id, order: i, statement: d.statement, justification: d.justification })),
    });
  }

  console.log("Seeding comparisons…");
  for (const c of COMPARISONS) {
    const data = { title: c.title, chapterId: c.chapter ? chapterId[c.chapter] : null, leftTitle: c.leftTitle, rightTitle: c.rightTitle, rows: c.rows, summary: c.summary, publishStatus: "PUBLISHED" as const };
    await save("formulaComparison", c.slug, { slug: c.slug }, c, data);
  }

  console.log("Seeding animated lessons…");
  for (const a of ANIMATIONS) {
    const data = {
      title: a.title, subjectId: subjectId[a.subject], chapterId: a.chapter ? chapterId[a.chapter] : null,
      topicId: a.topic ? topicId[a.topic] : null, intro: a.intro, steps: a.steps, mathExplanation: a.math,
      realLife: a.realLife, jeeApplication: a.jee, publishStatus: "PUBLISHED" as const,
    };
    await save("animation", a.key, { key: a.key }, a, data);
  }

  console.log("Seeding practice questions…");
  const topicChapter: Record<string, string> = {};
  const chapterTopicSeen = new Set<string>(); // same duplicate-slug rule as topic creation above
  for (const s of SYLLABUS) for (const c of s.chapters) for (const t of c.topics) {
    let slug = t.slug ?? slugify(t.name);
    if (chapterTopicSeen.has(slug)) slug = `${slug}-${c.slug}`;
    chapterTopicSeen.add(slug);
    topicChapter[slug] = c.slug;
  }

  const counters: Record<string, number> = {};
  const seededIds: { id: string; subject: string; type: QuestionType; answer?: number; level: number }[] = [];
  const all: QuestionSeed[] = ALL_QUESTIONS;
  for (const q of all) {
    const key = `${q.topic}-${q.level}`;
    counters[key] = (counters[key] ?? 0) + 1;
    const id = `seed-${q.topic}-l${q.level}-${counters[key]}`;
    const chSlug = topicChapter[q.topic];
    if (!chSlug) throw new Error(`Unknown topic in question: ${q.topic}`);
    const nCorrect = q.options?.filter((o) => o.correct).length ?? 0;
    if ((q.type === "MCQ" || q.type === "MATCH") && nCorrect !== 1) throw new Error(`${id}: ${q.type} must have exactly one correct option`);
    if (q.type === "MULTIPLE" && nCorrect < 1) throw new Error(`${id}: MULTIPLE needs at least one correct option`);
    if (q.type === "MATCH" && !q.match) throw new Error(`${id}: MATCH needs its two lists`);
    if (q.type === "NUMERICAL" && typeof q.answer !== "number") throw new Error(`${id}: numerical answer missing`);
    const data = {
      source: "PRACTICE" as const, type: q.type, subjectId: subjectId[chapterSubject[chSlug]], chapterId: chapterId[chSlug],
      topicId: topicId[q.topic], level: q.level, difficulty: q.difficulty as Difficulty, statement: q.statement,
      numericalAnswer: q.answer ?? null, numericalTolerance: q.tolerance ?? 0.01, matchLists: q.match ?? Prisma.JsonNull, solution: q.solution, conceptTested: q.concept,
      formulaUsed: q.formula, whyFormula: q.whyFormula, altMethod: q.alt ?? null, commonMistakes: q.mistakes,
      approxTimeSec: q.time, publishStatus: "PUBLISHED" as const,
    };
    if (deleted.has(`question:${id}`)) continue; // an administrator removed it
    const saved = await save("question", id, { id }, q, data);
    // most questions are written with the right option first, so the order is mixed once, the same way every time
    const options = q.type === "MCQ" ? pickSeeded(q.options ?? [], q.options?.length ?? 0, id) : q.options ?? [];
    if (!saved.kept) await syncOptions(db, id, options.map((o) => ({ text: o.text, isCorrect: !!o.correct, explanation: o.why })));
    seededIds.push({ id, subject: chapterSubject[chSlug], type: q.type, answer: q.answer, level: q.level });
  }
  // related questions: others in the same topic
  const byTopic: Record<string, string[]> = {};
  for (const s of seededIds) {
    const t = s.id.replace(/^seed-/, "").replace(/-l\d-\d+$/, "");
    (byTopic[t] ??= []).push(s.id);
  }
  for (const ids of Object.values(byTopic)) {
    for (const id of ids) await db.question.update({ where: { id }, data: { relatedIds: ids.filter((x) => x !== id).slice(0, 4) } });
  }

  console.log("Seeding paragraph-based questions…");
  for (const p of PASSAGES) {
    const pid = `para-${p.slug}`;
    // one an administrator edited or removed stays that way
    const passage = await db.passage.upsert({ where: { id: pid }, create: { id: pid, title: p.title, body: p.body }, update: {} });
    for (const [i, q] of p.questions.entries()) {
      const id = `${pid}-${i + 1}`, chSlug = topicChapter[q.topic];
      if (!chSlug) throw new Error(`Unknown topic in ${id}: ${q.topic}`);
      if (deleted.has(`question:${id}`) || (await db.question.findUnique({ where: { id }, select: { id: true } }))) continue;
      await db.question.create({ data: {
        id, source: "PRACTICE", type: q.type, exam: "ADVANCED", passageId: passage.id, subjectId: subjectId[chapterSubject[chSlug]], chapterId: chapterId[chSlug], topicId: topicId[q.topic], level: 5, difficulty: "HARD",
        statement: q.statement, numericalAnswer: q.answer ?? null, numericalTolerance: q.tolerance ?? 0.01, solution: q.solution, conceptTested: q.concept, formulaUsed: q.formula, whyFormula: q.whyFormula, altMethod: q.alt ?? null, commonMistakes: q.mistakes, approxTimeSec: q.time, publishStatus: "PUBLISHED",
      } });
      // the correct options are written first in the source, so the order is mixed once, the same way every time
      await syncOptions(db, id, pickSeeded(q.options ?? [], q.options?.length ?? 0, id).map((x) => ({ text: x.text, isCorrect: !!x.correct, explanation: x.why })));
    }
  }

  console.log("Seeding chemistry tools and flashcards…");
  for (const r of NAMED_REACTIONS) {
    const data = { name: r.name, chapterId: chapterId[r.chapter], reactant: r.reactant, reagents: r.reagents, product: r.product, equation: r.equation, mechanism: r.mechanism, notes: r.notes, publishStatus: "PUBLISHED" as const };
    await save("namedReaction", r.slug, { slug: r.slug }, r, data);
  }
  await db.inorganicException.deleteMany({ where: { title: { notIn: INORGANIC_EXCEPTIONS.map((e) => e.title) } } });
  for (const e of INORGANIC_EXCEPTIONS) {
    await save("inorganicException", slugify(e.title), { title: e.title }, e, { chapterId: chapterId[e.chapter], statement: e.statement, reason: e.reason, publishStatus: "PUBLISHED" });
  }
  // Cards are only added to an empty library, so ones an administrator changed or deleted stay that way.
  const firstCards = (await db.conceptCard.count()) === 0;
  for (const c of CONCEPT_CARDS) {
    if (firstCards || (await db.conceptCard.count({ where: { front: c.front, back: c.back } }))) await save("conceptCard", slugify(c.front), { front: c.front, back: c.back }, c, { chapterId: chapterId[c.chapter], publishStatus: "PUBLISHED" });
    else checkedStatus(`conceptCard:${slugify(c.front)}`, c);
  }

  console.log("Seeding starter mock test…");
  const mockId = "seed-starter-mock-1";
  const pattern = {
    sections: ["physics", "chemistry", "mathematics"].map((subject) => ({ subject, mcq: 8, numerical: 2 })),
    marks: { correct: 4, incorrectMcq: -1, incorrectNumerical: -1, unattempted: 0 },
  };
  await save("mockExam", mockId, { id: mockId }, pattern, { pattern, durationMin: 72, publishStatus: "PUBLISHED" }, { title: "JEE Main Starter Mock", kind: "CUSTOM",
      description: "A shortened mock in the JEE Main format (MCQ + numerical, +4/−1) built from the current question bank. Full 75-question mocks become available as the bank grows." });
  // Never rebuild a mock that students have attempted — their result pages depend on its question list.
  const attempted = await db.mockAttempt.count({ where: { mockExamId: mockId } });
  if (!attempted) await db.mockExamQuestion.deleteMany({ where: { mockExamId: mockId } });
  let order = 0;
  for (const section of attempted ? [] : pattern.sections) {
    const pool = seededIds.filter((q) => q.subject === section.subject);
    // spread across levels: take every other question for variety
    // spread the picks evenly across the pool so every level and topic is represented
    const mcqPool = pool.filter((q) => q.type === "MCQ");
    const mcq = Array.from({ length: Math.min(section.mcq, mcqPool.length) }, (_, k) => mcqPool[Math.floor((k * mcqPool.length) / section.mcq)]);
    // JEE Main 2027 Section B answers are integers
    const num = pool.filter((q) => q.type === "NUMERICAL" && Number.isInteger(q.answer)).slice(-section.numerical);
    for (const q of [...mcq, ...num]) {
      await db.mockExamQuestion.create({ data: { mockExamId: mockId, questionId: q.id, order: order++, section: section.subject } });
    }
  }

  console.log("Seeding full-length mock…");
  const fullId = "seed-full-mock-1";
  const fullPattern = {
    sections: ["physics", "chemistry", "mathematics"].map((subject) => ({ subject, mcq: 20, numerical: 5 })),
    marks: { correct: 4, incorrectMcq: -1, incorrectNumerical: -1, unattempted: 0 },
  };
  await save("mockExam", fullId, { id: fullId }, fullPattern, { pattern: fullPattern, durationMin: 180, publishStatus: "PUBLISHED" }, { title: "JEE Main Full Mock 6", kind: "FULL",
      description: "75 questions — 20 MCQ + 5 numerical per subject, 180 minutes, +4/−1 — assembled from the original practice bank." });
  const fullAttempted = await db.mockAttempt.count({ where: { mockExamId: fullId } });
  if (!fullAttempted) {
    await db.mockExamQuestion.deleteMany({ where: { mockExamId: fullId } });
    let o = 0;
    for (const section of fullPattern.sections) {
      const pool = seededIds.filter((q) => q.subject === section.subject);
      const pick = (type: QuestionType, n: number) => {
        // JEE Main 2027: Section B answers are integers, so only integer-answer numericals go into the JEE Main mock
        const list = pool.filter((q) => q.type === type && (type !== "NUMERICAL" || Number.isInteger(q.answer)));
        if (list.length < n) throw new Error(`Full mock needs ${n} ${type} in ${section.subject}, have ${list.length}`);
        return Array.from({ length: n }, (_, k) => list[Math.floor((k * list.length) / n)]);
      };
      for (const q of [...pick("MCQ", section.mcq), ...pick("NUMERICAL", section.numerical)]) {
        await db.mockExamQuestion.create({ data: { mockExamId: fullId, questionId: q.id, order: o++, section: section.subject } });
      }
    }
  }

  console.log("Seeding the five 2027 papers…");
  const marks = DEFAULT_SETTINGS.examPattern.marks;
  for (const m of MOCKS_2027) {
    const id = `seed-mock-${m.slug}`;
    const about = "75 original questions, medium to hard, written to the published 2027 syllabus and pattern. Not an official NTA paper. These questions are kept out of practice until you have taken the test.";
    await save("mockExam", id, { id }, m.slug, { description: about }, { title: `JEE Main Full Mock ${m.slug.slice(-1)}`, kind: "FULL", series: "FULL", durationMin: 180, pattern: { sections: fullPattern.sections, marks }, ranked: true, publishStatus: "PUBLISHED" });
    const items: { questionId: string; section: string }[] = [];
    for (const section of ["physics", "chemistry", "mathematics"] as const) {
      for (const [i, raw] of m[section].entries()) {
        const q = toSeed(raw), qid = `${id}-${section[0]}${i + 1}`, chSlug = topicChapter[q.topic];
        if (!chSlug) throw new Error(`Unknown topic in ${qid}: ${q.topic}`);
        const data = {
          source: "PRACTICE" as const, reserved: true, type: q.type, subjectId: subjectId[chapterSubject[chSlug]], chapterId: chapterId[chSlug], topicId: topicId[q.topic], level: null, difficulty: q.difficulty as Difficulty,
          statement: q.statement, numericalAnswer: q.answer ?? null, numericalTolerance: q.tolerance ?? 0.01, solution: q.solution, conceptTested: "", formulaUsed: "", whyFormula: "", commonMistakes: "", approxTimeSec: q.time, publishStatus: "PUBLISHED" as const,
        };
        const saved = await save("question", qid, { id: qid }, raw, data);
        // the correct option is written first in the source, so the order is mixed once, the same way every time
        if (!saved.kept) await syncOptions(db, qid, pickSeeded(q.options ?? [], 4, qid).map((o) => ({ text: o.text, isCorrect: !!o.correct, explanation: "" })));
        items.push({ questionId: qid, section });
      }
    }
    if (!(await db.mockAttempt.count({ where: { mockExamId: id } }))) {
      await db.mockExamQuestion.deleteMany({ where: { mockExamId: id } });
      await db.mockExamQuestion.createMany({ data: items.map((it, order) => ({ mockExamId: id, order, ...it })) });
    }
  }

  console.log("Seeding the JEE Advanced practice paper…");
  const adv = DEFAULT_SETTINGS.advancedPattern, advId = "seed-advanced-1";
  await save("mockExam", advId, { id: advId }, adv, {}, { title: "JEE Advanced Full Mock 1", kind: "FULL", series: "FULL", paper: "ADVANCED", durationMin: adv.durationMin, ranked: true, publishStatus: "PUBLISHED", pattern: { sections: [], marks, types: adv.types }, description: "48 original questions in the four formats of the 2026 Paper 1, with its marks. Some of them also appear in Question Gym levels 4 and 5." });
  if (!(await db.mockAttempt.count({ where: { mockExamId: advId } }))) {
    const items = ["physics", "chemistry", "mathematics"].flatMap((section) => (["MCQ", "MULTIPLE", "NUMERICAL", "MATCH"] as const).flatMap((type) => {
      const list = seededIds.filter((q) => q.subject === section && q.type === type && q.level >= 4), n = adv.perSubject[type];
      if (list.length < n) throw new Error(`Advanced paper needs ${n} ${type} in ${section}, have ${list.length}`);
      return pickSeeded(list, n, `${advId}:${section}:${type}`).map((q) => ({ questionId: q.id, section }));
    }));
    await db.mockExamQuestion.deleteMany({ where: { mockExamId: advId } });
    await db.mockExamQuestion.createMany({ data: items.map((it, order) => ({ mockExamId: advId, order, ...it })) });
  }

  console.log("Seeding past papers as tests…");
  await seedPyqExams(db, chapterId, subjectId, chapterSubject, marks);

  console.log("Seeding accounts…");
  // Default demo passwords are published in the README, so they are only allowed outside production.
  const isProd = process.env.NODE_ENV === "production";
  const envEmail = (v: string | undefined, fallback: string) => v?.trim().toLowerCase() || fallback; // sign-in looks emails up in lower case
  const adminEmail = envEmail(process.env.SEED_ADMIN_EMAIL, "admin@jee-edge.local");
  const adminPassword = process.env.SEED_ADMIN_PASSWORD?.trim() || (isProd ? undefined : "Admin@JeeEdge2027");
  const studentEmail = envEmail(process.env.SEED_STUDENT_EMAIL, "student@jee-edge.local");
  const studentPassword = process.env.SEED_STUDENT_PASSWORD?.trim() || (isProd ? undefined : "Student@JeeEdge2027");
  for (const [email, password, name, role] of [
    [adminEmail, adminPassword, "Content Admin", "ADMIN"],
    [studentEmail, studentPassword, "Demo Student", "STUDENT"],
  ] as const) {
    if (!password) {
      console.log(`  skipped ${role.toLowerCase()} account: set SEED_${role === "ADMIN" ? "ADMIN" : "STUDENT"}_PASSWORD to create it in production`);
      continue;
    }
    if (isProd && password.length < 12) throw new Error(`SEED_${role}_PASSWORD must be at least 12 characters in production`);
    const existing = await db.user.findUnique({ where: { email } });
    if (!existing) {
      await db.user.create({
        data: { email, name, role, passwordHash: await bcrypt.hash(password, 12), profile: { create: { examDate: new Date("2027-01-20T09:00:00+05:30") } } },
      });
      console.log(`  created ${role.toLowerCase()} account`);
    }
    if (role === "ADMIN") await syncAdmin(email, password, !existing);
  }

  await seedSamples();

  const signing = finishSigning();
  console.log(`  ${signing.checked} of ${signing.total} library items are signed off as checked`);
  const counts = await Promise.all([db.chapter.count(), db.topic.count(), db.note.count(), db.formula.count(), db.question.count(), db.animation.count()]);
  console.log(`Done: ${counts[0]} chapters, ${counts[1]} topics, ${counts[2]} notes, ${counts[3]} formulas, ${counts[4]} questions, ${counts[5]} animated lessons.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
