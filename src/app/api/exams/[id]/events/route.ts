import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { getSettings } from "@/lib/config";
import { CLIENT_KINDS, isNewWarning, PLAIN_KINDS, SAME_ACTION_MS, WARNING_KINDS } from "@/lib/proctor";

const schema = z.object({ kind: z.enum(CLIENT_KINDS), detail: z.string().max(200).default("") });
const MAX_EVENTS = 600;

/** Logs one event of an attempt. Without a camera check it is only a note for the student. The server, not the browser, decides what counts as a warning. */
export const POST = handler<{ params: { id: string } }>(async (req, { params }) => {
  const user = await apiUser();
  const input = await body(req, schema);
  const { proctor } = await getSettings();
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"proctor" + params.id}))`;
    const a = await tx.mockAttempt.findUnique({ where: { id: params.id }, include: { events: { where: { warning: true }, orderBy: { createdAt: "desc" } }, _count: { select: { events: true } } } });
    if (!a || a.userId !== user.id) throw new HttpError(404, "Attempt not found.");
    if (a.mode !== "PROCTORED" && !PLAIN_KINDS.includes(input.kind)) throw new HttpError(409, "This attempt is not camera-checked.");
    if (a.status !== "IN_PROGRESS") throw new HttpError(409, "This test has already been submitted.");
    if (a.mode !== "PROCTORED") {
      // one action can fire several browser events; keep the first
      const last = await tx.proctorEvent.findFirst({ where: { attemptId: a.id, kind: { in: WARNING_KINDS } }, orderBy: { createdAt: "desc" } });
      const left = WARNING_KINDS.includes(input.kind), repeat = left && !!last && Date.now() - last.createdAt.getTime() < SAME_ACTION_MS;
      if (!repeat && a._count.events < MAX_EVENTS) await tx.proctorEvent.create({ data: { attemptId: a.id, kind: input.kind, detail: input.detail } });
      return { recorded: !repeat, interruptions: await tx.proctorEvent.count({ where: { attemptId: a.id, kind: { in: WARNING_KINDS } } }) };
    }
    const warning = isNewWarning(input.kind, a.events[0]?.createdAt ?? null);
    const warnings = a.events.length + (warning ? 1 : 0);
    if (a._count.events < MAX_EVENTS || warning) await tx.proctorEvent.create({ data: { attemptId: a.id, kind: input.kind, detail: input.detail, warning } });
    if (warning && proctor.onLimit === "FLAG" && warnings >= proctor.warnLimit && !a.flaggedAt) {
      await tx.mockAttempt.update({ where: { id: a.id }, data: { flaggedAt: new Date(), flagReason: `${warnings} warnings (limit ${proctor.warnLimit})` } });
      await tx.proctorEvent.create({ data: { attemptId: a.id, kind: "LIMIT" } });
    }
    return { warning, warnings, limit: proctor.warnLimit, flags: proctor.onLimit === "FLAG" };
  });
});
