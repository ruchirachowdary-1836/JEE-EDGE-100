import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "./db";
import type { Role, User } from "@prisma/client";

export const SESSION_COOKIE = "jee_session";
const SESSION_DAYS = Number(process.env.SESSION_DAYS ?? 30);

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

/** Even a session that is used every day needs a new sign-in after this long. */
const MAX_SESSION_DAYS = 365;
/** Without "Remember me" the cookie goes when the browser closes, and the server forgets the session a day after its last use. */
const SHORT_SESSION_DAYS = 1;

const expiry = (persistent: boolean, createdAt = new Date()) =>
  new Date(Math.min(Date.now() + (persistent ? SESSION_DAYS : SHORT_SESSION_DAYS) * 86400_000, createdAt.getTime() + MAX_SESSION_DAYS * 86400_000));

export async function createSession(userId: string, persistent = true) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = expiry(persistent);
  await db.session.create({ data: { id: hashToken(token), userId, expiresAt, persistent } });
  setCookie(token, expiresAt, persistent);
}

function setCookie(token: string, expiresAt: Date, persistent: boolean) {
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(persistent ? { expires: expiresAt } : {}),
  });
}

/** Moves the expiry forward while the student keeps using the site. Called from a route handler, where cookies can be set. */
export async function refreshSession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return false;
  const s = await db.session.findUnique({ where: { id: hashToken(token) } });
  if (!s || s.expiresAt < new Date()) return false;
  const next = expiry(s.persistent, s.createdAt);
  // one write an hour is plenty
  if (next.getTime() - s.expiresAt.getTime() > 3600_000) {
    await db.session.updateMany({ where: { id: s.id }, data: { expiresAt: next } });
    setCookie(token, next, s.persistent);
  }
  return true;
}

export async function destroySession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: hashToken(token) } });
  cookies().delete(SESSION_COOKIE);
}

export type SessionUser = Pick<User, "id" | "email" | "name" | "role">;

export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { id: hashToken(token) },
    include: { user: { select: { id: true, email: true, name: true, role: true } } },
  });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  return session.user;
}

/** For server components/pages: redirects to the right sign-in page when signed out, and back here afterwards. */
export async function requireUser(role?: Role): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    const path = headers().get("x-path") ?? "";
    const q = new URLSearchParams();
    if (path && path !== "/dashboard" && path !== "/admin") q.set("next", path);
    if (cookies().has(SESSION_COOKIE)) q.set("expired", "1");
    redirect(`${role === "ADMIN" || /^\/admin(\/|\?|$)/.test(path) ? "/admin/login" : "/login"}${q.size ? `?${q}` : ""}`);
  }
  if (role && user.role !== role) redirect("/dashboard");
  return user;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** For route handlers: throws HttpError instead of redirecting. */
export async function apiUser(role?: Role): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Please sign in.");
  if (role && user.role !== role) throw new HttpError(403, "Not allowed.");
  return user;
}
