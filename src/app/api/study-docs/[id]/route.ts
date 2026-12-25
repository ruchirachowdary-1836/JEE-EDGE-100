import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";

type Ctx = { params: { id: string } };
export const PATCH = handler<Ctx>(async (req, { params }) => {
  const user = await apiUser();
  const data = await body(req, z.object({ title: z.string().trim().min(2).max(120), body: z.string().trim().min(1).max(60_000) }));
  if (!(await db.studyDoc.updateMany({ where: { id: params.id, userId: user.id }, data })).count) throw new HttpError(404, "Notes not found.");
});
export const DELETE = handler<Ctx>(async (_req, { params }) => {
  const user = await apiUser();
  if (!(await db.studyDoc.deleteMany({ where: { id: params.id, userId: user.id } })).count) throw new HttpError(404, "Notes not found.");
});
