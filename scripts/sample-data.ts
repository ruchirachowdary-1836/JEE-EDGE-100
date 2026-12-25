/* Adds or removes the invented students of src/lib/sample-data.ts in the LOCAL database.
 *   npm run sample:add / npm run sample:remove
 * On a hosted app the seed adds them once; set SAMPLE_STUDENTS=off and deploy to remove them. */
import { PrismaClient } from "@prisma/client";
import { addSamples, removeSamples } from "@/lib/sample-data";

const db = new PrismaClient();
async function main() {
  const { hostname } = new URL(process.env.DATABASE_URL ?? "");
  if (!["localhost", "127.0.0.1", "[::1]"].includes(hostname)) throw new Error("This script only changes a database on this computer.");
  if (process.argv.includes("--remove")) return console.log(`Removed ${await removeSamples(db)} sample students.`);
  const r = await addSamples(db);
  console.log(`Added ${r.students} sample students with ${r.exams} exams.`);
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; }).finally(() => db.$disconnect());
