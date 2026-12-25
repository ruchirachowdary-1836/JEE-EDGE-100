import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { PrismaClient } from "@prisma/client";

/**
 * Loads one piece of the built-in library without undoing what an administrator did to it.
 *
 * - Edited in the admin pages: the seed leaves the whole item alone.
 * - Published, hidden or reviewed there: the text is refreshed but those choices stay.
 * - Otherwise: the item gets the text from /content, and counts as checked only if this exact text was signed off in
 *   content/checked.json (see docs/CONTENT-REVIEW.md). Changing the text without signing it off again puts it back in the queue.
 */
const FILE = join(process.cwd(), "content", "checked.json");
const SIGN = process.env.SIGN_CONTENT === "1";
const signed: Record<string, string> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, "utf8")) : {};
const now: Record<string, string> = {};

export const fingerprint = (source: unknown) => createHash("sha256").update(JSON.stringify(source)).digest("hex").slice(0, 12);

export function checkedStatus(key: string, source: unknown) {
  now[key] = fingerprint(source);
  return SIGN || signed[key] === now[key] ? ("VERIFIED" as const) : ("PENDING" as const);
}

/** Writes the sign-off list, only when asked to with SIGN_CONTENT=1. */
export function finishSigning() {
  if (SIGN) writeFileSync(FILE, JSON.stringify(now, null, 0).replaceAll(",", ",\n") + "\n");
  return { total: Object.keys(now).length, checked: SIGN ? Object.keys(now).length : Object.keys(now).filter((k) => signed[k] === now[k]).length };
}

export async function library(db: PrismaClient) {
  const log = await db.auditLog.findMany({ where: { action: { startsWith: "content." } }, select: { action: true, target: true } });
  const targets = (...actions: string[]) => new Set(log.filter((l) => actions.includes(l.action)).map((l) => l.target));
  const edited = targets("content.save"), deleted = targets("content.delete");
  const handled = targets("content.publish", "content.unpublish", "content.review");

  /** `key` is a stable name for the sign-off list, `where` finds the row, `source` is the text from /content. */
  async function save(model: string, key: string, where: Record<string, string>, source: unknown, data: Record<string, unknown>, onCreate: Record<string, unknown> = {}): Promise<{ id: string; kept: boolean }> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const table = (db as any)[model];
    const status = checkedStatus(`${model}:${key}`, source);
    const row = await table.findFirst({ where, select: { id: true, reviewStatus: true } });
    if (!row) return { id: (await table.create({ data: { ...where, ...data, ...onCreate, reviewStatus: status }, select: { id: true } })).id, kept: false };
    const target = `${model}:${row.id}`;
    if (edited.has(target)) return { id: row.id, kept: true };
    const { publishStatus, ...text } = data;
    const review = status === "PENDING" ? { reviewStatus: status } : row.reviewStatus === "PENDING" && !handled.has(target) ? { reviewStatus: status } : {};
    await table.update({ where: { id: row.id }, data: { ...text, ...review, ...(handled.has(target) || !publishStatus ? {} : { publishStatus }) } });
    return { id: row.id, kept: false };
  }
  return { save, deleted };
}
