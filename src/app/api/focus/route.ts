import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { advance, modeSeconds, partial, pause, resetTimer, start, switchMode } from "@/lib/focus";
import { commit, conflict, focusView, loadTimer, settle } from "@/lib/focus-server";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["start", "pause", "reset", "skip", "complete"]) }),
  z.object({ action: z.literal("mode"), mode: z.enum(["FOCUS", "SHORT", "LONG"]) }),
  z.object({
    action: z.literal("settings"), focusMin: z.number().int().min(5).max(120), shortMin: z.number().int().min(1).max(60), longMin: z.number().int().min(1).max(60),
    longEvery: z.number().int().min(2).max(8), autoStart: z.boolean(), sound: z.boolean(),
  }),
]);

export const GET = handler(async () => {
  const user = await apiUser();
  const { timer, done } = await settle(await loadTimer(user.id));
  return { ...(await focusView(timer)), finished: done?.mode ?? null };
});

export const POST = handler(async (req) => {
  const user = await apiUser();
  const input = await body(req, schema);
  // a session that already ran out is recorded before anything else happens
  const { timer: t, done } = await settle(await loadTimer(user.id), input.action === "complete");
  let ok = true;
  if (!done) {
    if (input.action === "start") {
      if (t.status !== "RUNNING") ok = await commit(t, start(t));
    } else if (input.action === "pause") {
      if (t.status === "RUNNING") ok = await commit(t, pause(t));
    } else if (input.action === "reset") ok = await commit(t, resetTimer(t), partial(t));
    else if (input.action === "skip") ok = await commit(t, advance(t, false), partial(t));
    else if (input.action === "mode") ok = await commit(t, switchMode(t, input.mode), partial(t));
  }
  if (input.action === "settings") {
    const { action: _a, ...s } = input;
    // new lengths apply to the next session; a running or paused one keeps its own
    const sec = modeSeconds(s, t.mode);
    ok = await commit(t, { ...s, ...(t.status === "IDLE" ? { durationSec: sec, remainingSec: sec } : {}) });
  }
  if (!ok) conflict();
  return { ...(await focusView(await loadTimer(user.id))), finished: done?.mode ?? null };
});
