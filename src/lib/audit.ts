import "server-only";
import { db } from "./db";
import type { SessionUser } from "./auth";

/** Keeps a record of what administrators change. Never pass passwords, tokens or answers here. */
export async function audit(admin: Pick<SessionUser, "email">, action: string, target = "", detail = "") {
  await db.auditLog.create({ data: { actor: admin.email, action, target: target.slice(0, 200), detail: detail.slice(0, 1000) } });
}
