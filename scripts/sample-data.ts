/* Fills the LOCAL dashboard with invented students, for demonstrations.
 *   npm run sample:add      add them (replaces earlier sample data)
 *   npm run sample:remove   remove them
 * Every record has an id starting with "sample-", which makes the dashboard, CSV files and marksheets say "Sample data".
 * It refuses to run against a hosted database, so invented marks never mix with real students. */
import { PrismaClient } from "@prisma/client";
import { ALL_QUESTIONS_WITH_MOCKS } from "@site/lib/data";
import { PAPERS_2027 } from "@site/lib/mocks";
import { scoreTest, toMeta, toReport } from "@site/lib/score";
import { SAMPLE_PREFIX } from "@/lib/sample";

const db = new PrismaClient();
const byId = new Map(ALL_QUESTIONS_WITH_MOCKS.map((q) => [q.id, q]));
const metaById = new Map(ALL_QUESTIONS_WITH_MOCKS.map((q) => [q.id, toMeta(q)]));
const DAY = 86400_000;

// invented names; example.com addresses and +91 00000 numbers belong to nobody
const PEOPLE: [string, string, string, string, string, number][] = [
  ["Aarav Menon", "Class 12", "Kochi", "Kerala", "Lakeside Senior Secondary", 84], ["Ishita Bose", "Class 12", "Kolkata", "West Bengal", "Riverbank Public School", 72],
  ["Rohan Kulkarni", "Class 12 passed (repeater)", "Pune", "Maharashtra", "Hilltop Study Centre", 91], ["Tanvi Joshi", "Class 11", "Nagpur", "Maharashtra", "Greenfield Junior College", 67],
  ["Kabir Malhotra", "Class 12", "Chandigarh", "Punjab", "Northgate School", 78], ["Nandini Iyer", "Class 12", "Chennai", "Tamil Nadu", "Seaview Matriculation School", 88],
  ["Yash Agarwal", "Class 11", "Jaipur", "Rajasthan", "Amber Valley School", 65], ["Diya Nambiar", "Class 12 passed (repeater)", "Kozhikode", "Kerala", "Lakeside Study Centre", 93],
  ["Arjun Saxena", "Class 12", "Lucknow", "Uttar Pradesh", "Gomti Public School", 74], ["Mira Deshpande", "Class 12", "Nashik", "Maharashtra", "Vineyard Junior College", 81],
  ["Farhan Qureshi", "Class 11", "Bhopal", "Madhya Pradesh", "Upper Lake School", 69], ["Ritika Chawla", "Class 12", "Delhi", "Delhi", "Garden Road School", 86],
  ["Siddharth Pillai", "Class 12", "Bengaluru", "Karnataka", "Silver Oak PU College", 76], ["Aditi Mishra", "Class 12 passed (repeater)", "Varanasi", "Uttar Pradesh", "Ghatside Study Centre", 90],
  ["Vikram Solanki", "Class 12", "Ahmedabad", "Gujarat", "Sabar Higher Secondary", 83],
];

let seed = 20270120;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

/** Right and wrong counts that give exactly `marks` in a 75-question paper. */
function split(marks: number) {
  const all: [number, number][] = [];
  for (let w = 0; w <= 16; w++) if ((marks + w) % 4 === 0 && (marks + w) / 4 + w <= 75) all.push([(marks + w) / 4, w]);
  return all[int(0, all.length - 1)];
}

async function main() {
  const { hostname } = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(hostname)) throw new Error("Sample data is only allowed in a database on this computer.");
  const { count } = await db.siteStudent.deleteMany({ where: { id: { startsWith: SAMPLE_PREFIX } } });
  if (process.argv.includes("--remove")) return console.log(`Removed ${count} sample students.`);

  let exams = 0;
  for (const [n, [name, className, city, state, school, level]] of PEOPLE.entries()) {
    const id = `${SAMPLE_PREFIX}${n + 1}`, joined = new Date(Date.now() - int(24, 34) * DAY);
    const steps = [[-4, 0, 4], [-3, 3], [-5, -1, 1, 5]][n % 3]; // improving, with the mean at `level`
    await db.siteStudent.create({ data: { id, name, className, city, state, school, email: `${name.toLowerCase().replace(/ /g, ".")}@example.com`, phone: `+9100000000${String(n + 1).padStart(2, "0")}`, consentAt: joined, createdAt: joined, lastSeenAt: new Date(Date.now() - int(0, 2) * DAY) } });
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
      await db.siteResult.create({ data: { id: testId, studentId: id, testId, kind: rec.kind!, title: rec.title, score: rec.score, max: rec.max, correct: rec.correct, incorrect: rec.incorrect, unattempted: rec.unattempted, usedSec: used, durationSec: rec.durationSec, report: report as object, takenAt: new Date(takenAt) } });
      exams++;
    }
  }
  console.log(`Added ${PEOPLE.length} sample students with ${exams} exams.`);
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => db.$disconnect());
