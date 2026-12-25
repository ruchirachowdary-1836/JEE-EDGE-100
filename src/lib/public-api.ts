import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { HttpError } from "./auth";
import { clientIp } from "./rate-limit";

/**
 * Endpoints called by the GitHub Pages site. They never read cookies, so the usual same-origin rule is replaced by an
 * explicit list of allowed sites.
 */
const ALLOWED = (process.env.RESULTS_ALLOWED_ORIGINS ?? "https://ruchirachowdary-1836.github.io").split(",").map((s) => s.trim()).filter(Boolean);
const MAX_BYTES = 200_000;

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin");
  return origin && ALLOWED.includes(origin) ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type", "Access-Control-Max-Age": "86400", Vary: "Origin" } : { Vary: "Origin" };
}

export const publicOptions = async (req: Request) => new NextResponse(null, { status: 204, headers: cors(req) });

export function publicPost(fn: (json: unknown, ip: string) => Promise<object>) {
  return async (req: Request) => {
    const headers = { ...cors(req), "Cache-Control": "no-store" };
    const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers });
    try {
      const origin = req.headers.get("origin");
      if (origin && !ALLOWED.includes(origin)) return fail(403, "This site is not allowed to use this service.");
      const raw = await req.text();
      if (raw.length > MAX_BYTES) return fail(413, "Submission is too large.");
      let json: unknown;
      try { json = JSON.parse(raw); } catch { return fail(400, "Request body must be JSON."); }
      return NextResponse.json({ ok: true, ...(await fn(json, clientIp(req))) }, { headers });
    } catch (e) {
      if (e instanceof ZodError) return fail(400, e.issues.map((i) => i.message).join(". "));
      if (e instanceof HttpError) return fail(e.status, e.message);
      console.error(e);
      return fail(500, "Something went wrong on the server.");
    }
  };
}
