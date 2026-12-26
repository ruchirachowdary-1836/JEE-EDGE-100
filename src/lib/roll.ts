import { db } from "@/lib/db";
import { isSample } from "@/lib/sample";

/** The year a student sits JEE: 2027 for Class 12 and repeaters this year, 2028 for Class 11. A new school year starts in June. */
export function batchOf(className: string, now = new Date()): number | null {
  if (!className.trim()) return null;
  return now.getFullYear() + (now.getMonth() >= 5 ? 1 : 0) + (/11/.test(className) ? 1 : 0);
}
export const rollText = (batch: number, n: number) => `${String(batch).slice(-2)}JE${String(n).padStart(3, "0")}`;

/** Gives a student a roll number once their class is known, and keeps it. Only a change of class that means another exam year
 *  (say, Class 12 chosen by mistake) brings a new one. A number is never given to a second student. */
export async function rollFor(userId: string, classChanged = false): Promise<string | null> {
  const u = await db.user.findUnique({ where: { id: userId }, select: { role: true, className: true, rollNo: true } });
  const batch = u && u.role === "STUDENT" && !isSample(userId) ? batchOf(u.className) : null;
  if (!u || !batch || (u.rollNo && (!classChanged || u.rollNo.startsWith(rollText(batch, 0).slice(0, 4))))) return u?.rollNo ?? null;
  return db.$transaction(async (tx) => {
    const { last } = await tx.rollCounter.upsert({ where: { batch }, create: { batch, last: 1 }, update: { last: { increment: 1 } } });
    // the counter row is locked here, so a second request for the same student sees the number the first one saved
    const now = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { rollNo: true } });
    if (now.rollNo !== u.rollNo) { await tx.rollCounter.update({ where: { batch }, data: { last: { decrement: 1 } } }); return now.rollNo; }
    const rollNo = rollText(batch, last);
    await tx.user.update({ where: { id: userId }, data: { rollNo } });
    return rollNo;
  });
}
