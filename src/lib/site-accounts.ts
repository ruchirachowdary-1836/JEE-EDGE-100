import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import { HttpError } from "./auth";
import { phoneSchema } from "./phone";
import { blocked, clearKey, hit } from "./rate-limit";

/**
 * Accounts of the public site. Students enter with email and phone, without a password, so a sign-in never returns
 * anything beyond the account name: marks and other details can only be read from the admin dashboard.
 */
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const str = (max: number) => z.string().trim().max(max).default("");
const email = z.string().trim().toLowerCase().email("Enter a valid email address").max(120);

export const siteLoginSchema = z.object({ name: z.string().trim().min(2).max(60), email, phone: phoneSchema });
export const siteRegisterSchema = siteLoginSchema.extend({
  className: z.string().trim().min(1, "Choose your class").max(30), city: z.string().trim().min(1, "Enter your city").max(60),
  school: str(100), state: str(60), consent: z.literal(true),
});

const WINDOW_MS = 15 * 60_000;

async function open(s: { id: string; name: string }) {
  const token = randomBytes(32).toString("base64url");
  await db.siteSession.create({ data: { id: hash(token), studentId: s.id } });
  return { token, name: s.name };
}

export async function siteLogin(i: z.infer<typeof siteLoginSchema>, ip: string) {
  // Only wrong phone numbers count, so a class behind one address is not locked out.
  const limits: [string, number][] = [[`site-login:${i.email}`, 8], [`site-login-ip:${ip}`, 60]];
  if (limits.some(([k, n]) => blocked(k, n).blocked)) throw new HttpError(429, "Too many attempts. Try again in 15 minutes.");
  const s = await db.siteStudent.findUnique({ where: { email: i.email } });
  if (!s) return { found: false as const };
  if (s.phone !== i.phone) {
    for (const [k] of limits) hit(k, Infinity, WINDOW_MS);
    throw new HttpError(401, "This email already has an account with a different phone number. Enter the number you signed up with.");
  }
  clearKey(limits[0][0]);
  await db.siteStudent.update({ where: { id: s.id }, data: { lastSeenAt: new Date() } });
  return { found: true as const, ...(await open(s)) };
}

export async function siteRegister({ consent: _c, ...data }: z.infer<typeof siteRegisterSchema>, ip: string) {
  if (!hit(`site-register:${ip}`, 100, 3600_000).allowed) throw new HttpError(429, "Too many new accounts from this network. Try again later.");
  if (await db.siteStudent.findUnique({ where: { email: data.email } })) throw new HttpError(409, "An account with this email already exists. Go back and sign in.");
  return open(await db.siteStudent.create({ data: { ...data, consentAt: new Date() } }));
}

export async function studentByToken(token: string) {
  const s = await db.siteSession.findUnique({ where: { id: hash(token) }, include: { student: true } });
  if (!s) throw new HttpError(401, "Please sign in again.");
  return s.student;
}

export async function siteLogout(token: string) {
  await db.siteSession.deleteMany({ where: { id: hash(token) } });
}
