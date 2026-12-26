import { z } from "zod";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import { ensureTimetable, fillPaper, isScheduled, SCHEDULED, swapQuestion } from "@/lib/timetable";
import { when } from "@/lib/timetable-plan";

const id = z.string().max(40).refine(isScheduled, "Not a paper of the timetable");
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("publish-now"), id }),
  /** opens by itself at its set time */
  z.object({ action: z.literal("on-time"), id }),
  z.object({ action: z.literal("hold"), id }),
  z.object({ action: z.literal("all-on-time") }),
  z.object({ action: z.literal("hold-all") }),
  z.object({ action: z.literal("time"), id, opensAt: z.string().datetime({ offset: true }), closesAt: z.string().datetime({ offset: true }) }),
  z.object({ action: z.literal("swap"), id, questionId: z.string().min(1).max(60) }),
]);

export const POST = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const input = await body(req, schema);
  await ensureTimetable();
  const now = new Date();
  if (input.action === "all-on-time" || input.action === "hold-all") {
    const publishStatus = input.action === "hold-all" ? "DRAFT" : "PUBLISHED";
    const { count } = await db.mockExam.updateMany({ where: { ...SCHEDULED, opensAt: { gt: now }, publishStatus: { not: publishStatus } }, data: { publishStatus } });
    await audit(admin, input.action === "hold-all" ? "Held all coming papers" : "Set all coming papers to publish on time", "timetable", `${count} papers`);
    return { count };
  }
  const m = await db.mockExam.findUnique({ where: { id: input.id }, include: { _count: { select: { attempts: true } } } });
  if (!m || !m.opensAt || !m.closesAt) throw new HttpError(404, "Paper not found.");
  if (input.action === "swap") { await swapQuestion(m.id, input.questionId); await audit(admin, "Changed a question", m.id, input.questionId); return { ok: true }; }
  if (input.action === "hold") {
    await db.mockExam.update({ where: { id: m.id }, data: { publishStatus: "DRAFT" } });
  } else if (input.action === "on-time") {
    if (m.closesAt <= now) throw new HttpError(400, "This paper's time is over. Change its time, or publish it now.");
    await db.mockExam.update({ where: { id: m.id }, data: { publishStatus: "PUBLISHED" } });
  } else if (input.action === "publish-now") {
    if (!(await fillPaper(m.id))) throw new HttpError(400, "This paper has no questions. Add questions to the bank first.");
    const running = m.publishStatus === "PUBLISHED" && m.opensAt <= now && m.closesAt > now;
    if (!running) {
      // let out early, or too late to finish: it stays open for as long as it was planned to
      const keep = m.opensAt <= now && m.closesAt.getTime() >= now.getTime() + m.durationMin * 60_000;
      await db.mockExam.update({ where: { id: m.id }, data: { publishStatus: "PUBLISHED", opensAt: now, ...(keep ? {} : { closesAt: new Date(now.getTime() + m.closesAt.getTime() - m.opensAt.getTime()) }) } });
    }
  } else {
    const opensAt = new Date(input.opensAt), closesAt = new Date(input.closesAt);
    if (closesAt.getTime() - opensAt.getTime() < m.durationMin * 60_000) throw new HttpError(400, `The paper takes ${m.durationMin} minutes, so it must stay open for at least that long.`);
    if (closesAt <= now) throw new HttpError(400, "The closing time has already passed.");
    if (m._count.attempts && opensAt.getTime() !== m.opensAt.getTime()) throw new HttpError(409, "A student has already started this paper. You can still change when it closes.");
    await db.mockExam.update({ where: { id: m.id }, data: { opensAt, closesAt } });
  }
  const after = await db.mockExam.findUniqueOrThrow({ where: { id: m.id }, select: { opensAt: true, closesAt: true } });
  await audit(admin, { hold: "Held a paper", "on-time": "Set a paper to publish on time", "publish-now": "Published a paper now", time: "Changed a paper's time" }[input.action], m.id, `${m.title}: ${when(after.opensAt!)} to ${when(after.closesAt!)}`);
  return { ok: true };
});
