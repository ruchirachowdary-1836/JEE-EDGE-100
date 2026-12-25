import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { audit } from "@/lib/audit";

const schema = z.object({ attemptId: z.string().min(1), result: z.enum(["CLEARED", "UPHELD"]), note: z.string().trim().max(1000).default("") });

/** An administrator's decision on a flagged attempt. Upheld attempts leave the ranking; marks are never changed. */
export const POST = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const input = await body(req, schema);
  if (input.result === "UPHELD" && input.note.length < 5) throw new HttpError(400, "Write a short reason before removing an attempt from the ranking.");
  const done = await db.mockAttempt.updateMany({ where: { id: input.attemptId, mode: "PROCTORED" }, data: { reviewResult: input.result, reviewNote: input.note, reviewedAt: new Date() } });
  if (!done.count) throw new HttpError(404, "Attempt not found.");
  await audit(admin, input.result === "CLEARED" ? "Cleared a flagged attempt" : "Removed an attempt from the ranking", input.attemptId, input.note);
  return { ok: true };
});
