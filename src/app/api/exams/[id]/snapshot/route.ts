import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { getSettings } from "@/lib/config";

const schema = z.object({ jpeg: z.string().max(90_000).regex(/^[A-Za-z0-9+/]+=*$/) });

/** Saves one small picture, only for a live attempt whose student agreed to pictures, and never faster than the setting. */
export const POST = handler<{ params: { id: string } }>(async (req, { params }) => {
  const user = await apiUser();
  const input = await body(req, schema);
  const { proctor } = await getSettings();
  const a = await db.mockAttempt.findUnique({ where: { id: params.id }, include: { snapshots: { orderBy: { takenAt: "desc" }, take: 1, select: { takenAt: true } } } });
  if (!a || a.userId !== user.id) throw new HttpError(404, "Attempt not found.");
  if (a.status !== "IN_PROGRESS" || a.mode !== "PROCTORED") throw new HttpError(409, "This attempt is not being camera-checked.");
  if (!proctor.snapshotSec || !(a.consent as { pictures?: boolean } | null)?.pictures) throw new HttpError(403, "Pictures are not being saved for this attempt.");
  if (a.snapshots[0] && Date.now() - a.snapshots[0].takenAt.getTime() < (proctor.snapshotSec - 5) * 1000) return { saved: false };
  const data = Buffer.from(input.jpeg, "base64");
  if (data[0] !== 0xff || data[1] !== 0xd8) throw new HttpError(400, "Not a JPEG picture.");
  const now = new Date();
  await db.proctorSnapshot.deleteMany({ where: { expiresAt: { lt: now } } });
  await db.proctorSnapshot.create({ data: { attemptId: a.id, data, expiresAt: new Date(now.getTime() + proctor.snapshotDays * 86400_000) } });
  return { saved: true };
});
