import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { dailyFor, moveDaily, tickDaily } from "@/lib/daily-server";

const schema = z.union([
  z.object({ id: z.string().min(1).max(60), done: z.boolean() }),
  z.object({ id: z.string().min(1).max(60), moveTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date") }),
]);

export const GET = handler(async () => ({ tasks: await dailyFor((await apiUser()).id) }));
export const PATCH = handler(async (req) => {
  const user = await apiUser(), input = await body(req, schema);
  if ("done" in input) await tickDaily(user.id, input.id, input.done);
  else await moveDaily(user.id, input.id, input.moveTo);
  return { tasks: await dailyFor(user.id) };
});
