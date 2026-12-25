import type { Prisma, PrismaClient } from "@prisma/client";
import { ALL_QUESTIONS_WITH_MOCKS } from "@site/lib/data";
import { PAPERS_2027 } from "@site/lib/mocks";
import { scoreTest, toMeta, toReport } from "@site/lib/score";
import { SAMPLE_PREFIX } from "./sample";

/** Invented students for demonstrations. Their ids start with "sample-", and their names say "Sample Student", so they cannot be mistaken for real ones. */
const byId = new Map(ALL_QUESTIONS_WITH_MOCKS.map((q) => [q.id, q]));
const metaById = new Map(ALL_QUESTIONS_WITH_MOCKS.map((q) => [q.id, toMeta(q)]));
const DAY = 86400_000;

// invented names; example.com addresses and +91 00000 numbers belong to nobody
const PEOPLE: [string, string, string, string, string, number][] = [
  ["Sample Student 01", "Class 12", "Kochi", "Kerala", "Lakeside Senior Secondary", 84], ["Sample Student 02", "Class 12", "Kolkata", "West Bengal", "Riverbank Public School", 72],
  ["Sample Student 03", "Class 12 passed (repeater)", "Pune", "Maharashtra", "Hilltop Study Centre", 91], ["Sample Student 04", "Class 11", "Nagpur", "Maharashtra", "Greenfield Junior College", 67],
  ["Sample Student 05", "Class 12", "Chandigarh", "Punjab", "Northgate School", 78], ["Sample Student 06", "Class 12", "Chennai", "Tamil Nadu", "Seaview Matriculation School", 88],
  ["Sample Student 07", "Class 11", "Jaipur", "Rajasthan", "Amber Valley School", 65], ["Sample Student 08", "Class 12 passed (repeater)", "Kozhikode", "Kerala", "Lakeside Study Centre", 93],
  ["Sample Student 09", "Class 12", "Lucknow", "Uttar Pradesh", "Gomti Public School", 74], ["Sample Student 10", "Class 12", "Nashik", "Maharashtra", "Vineyard Junior College", 81],
  ["Sample Student 11", "Class 11", "Bhopal", "Madhya Pradesh", "Upper Lake School", 69], ["Sample Student 12", "Class 12", "Delhi", "Delhi", "Garden Road School", 86],
  ["Sample Student 13", "Class 12", "Bengaluru", "Karnataka", "Silver Oak PU College", 76], ["Sample Student 14", "Class 12 passed (repeater)", "Varanasi", "Uttar Pradesh", "Ghatside Study Centre", 90],
  ["Sample Student 15", "Class 12", "Ahmedabad", "Gujarat", "Sabar Higher Secondary", 83],
];

let seed = 0;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

/** Right and wrong counts that give exactly `marks` in a 75-question paper. */
function split(marks: number) {
  const all: [number, number][] = [];
  for (let w = 0; w <= 16; w++) if ((marks + w) % 4 === 0 && (marks + w) / 4 + w <= 75) all.push([(marks + w) / 4, w]);
  return all[int(0, all.length - 1)];
}

export async function removeSamples(db: PrismaClient) {
  return (await db.siteStudent.deleteMany({ where: { id: { startsWith: SAMPLE_PREFIX } } })).count;
}

/** Adds the sample students with their exams, replacing earlier ones. */
export async function addSamples(db: PrismaClient) {
  seed = 20270120;
  const students: Prisma.SiteStudentCreateManyInput[] = [], results: Prisma.SiteResultCreateManyInput[] = [];
  for (const [n, [name, className, city, state, school, level]] of PEOPLE.entries()) {
    const id = `${SAMPLE_PREFIX}${n + 1}`, joined = new Date(Date.now() - int(24, 34) * DAY);
    const steps = [[-4, 0, 4], [-3, 3], [-5, -1, 1, 5]][n % 3]; // improving, with the mean at `level`
    students.push({ id, name, className, city, state, school, email: `sample${String(n + 1).padStart(2, "0")}@example.com`, phone: `+9100000000${String(n + 1).padStart(2, "0")}`, consentAt: joined, createdAt: joined, lastSeenAt: new Date(Date.now() - int(0, 2) * DAY) });
    for (const [k, step] of steps.entries()) {
      const paper = PAPERS_2027[(n + k) % PAPERS_2027.length];
      const [right, wrong] = split(Math.min(97, level + step) * 3);
      // the same few chapters go wrong each time, so the analysis has something to find
      const weak = (qid: string) => { let h = n * 7919; for (const c of byId.get(qid)!.chapterSlug) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 100) / 100; };
      const order = [...paper.ids].sort((a, b) => weak(a) + rnd() * 0.5 - (weak(b) + rnd() * 0.5));
      const resp: Record<string, { opt: number | null; num: string }> = {}, qTime: Record<string, number> = {};
      order.forEach((qid, i) => {
        const q = byId.get(qid)!, ok = i < right, bad = !ok && i < right + wrong;
        qTime[qid] = ok ? int(55, 170) : bad ? int(120, 260) : int(5, 60);
        resp[qid] = q.type === "NUMERICAL" ? { opt: null, num: ok ? String(q.answer) : bad ? String(Number(q.answer) + int(1, 5)) : "" } : { opt: ok || bad ? q.options!.findIndex((o) => !!o.correct === ok) : null, num: "" };
      });
      const used = Math.min(paper.durationSec, Object.values(qTime).reduce((a, b) => a + b, 0));
      const takenAt = joined.getTime() + (k + 1) * 5 * DAY + int(0, 8) * 3600_000;
      const testId = `${id}-exam-${k + 1}`;
      const rec = scoreTest({ id: testId, title: paper.title, ids: paper.ids, durationSec: paper.durationSec, resp, numericalCap: paper.numericalCap, qTime, kind: `mock-${paper.slug}` }, byId, used, takenAt);
      if (rec.score !== right * 4 - wrong) throw new Error(`${testId}: scored ${rec.score}, planned ${right * 4 - wrong}`);
      const { candidate: _c, ...report } = toReport(rec, metaById, { name: "" });
      results.push({ id: testId, studentId: id, testId, kind: rec.kind!, title: rec.title, score: rec.score, max: rec.max, correct: rec.correct, incorrect: rec.incorrect, unattempted: rec.unattempted, usedSec: used, durationSec: rec.durationSec, report: report as object, takenAt: new Date(takenAt) });
    }
  }
  await db.$transaction([
    db.siteStudent.deleteMany({ where: { id: { startsWith: SAMPLE_PREFIX } } }),
    db.siteStudent.createMany({ data: students }),
    db.siteResult.createMany({ data: results }),
  ]);
  return { students: students.length, exams: results.length };
}
