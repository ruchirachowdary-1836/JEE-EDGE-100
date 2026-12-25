import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";
import { hashPassword, HttpError } from "./auth";

const HOURS = 24;
const sha = (t: string) => createHash("sha256").update(t).digest("hex");

/** Remembers that someone asked. Silent when the email is unknown. */
export async function requestReset(email: string) {
  const user = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (!user) return;
  const open = await db.passwordReset.findFirst({ where: { userId: user.id, usedAt: null, tokenHash: null } });
  if (!open) await db.passwordReset.create({ data: { userId: user.id } });
}

/** Makes a one-time token for the admin to pass on. Earlier links of the same user stop working. */
export async function issueReset(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (!user) throw new HttpError(404, "Account not found.");
  const token = randomBytes(32).toString("base64url"), expiresAt = new Date(Date.now() + HOURS * 3600_000);
  await db.$transaction([
    db.passwordReset.deleteMany({ where: { userId, usedAt: null } }),
    db.passwordReset.create({ data: { userId, requested: false, tokenHash: sha(token), expiresAt } }),
  ]);
  return { token, expiresAt };
}

/** Sets the new password and signs every device out. */
export async function redeemReset(token: string, password: string) {
  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    const row = await tx.passwordReset.findUnique({ where: { tokenHash: sha(token) } });
    // claiming the row first means two requests cannot both use the link
    const { count } = row ? await tx.passwordReset.updateMany({ where: { id: row.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } }) : { count: 0 };
    if (!row || !count) throw new HttpError(400, "This link has expired or was already used. Ask for a new one.");
    await tx.user.update({ where: { id: row.userId }, data: { passwordHash } });
    await tx.session.deleteMany({ where: { userId: row.userId } });
  });
}
