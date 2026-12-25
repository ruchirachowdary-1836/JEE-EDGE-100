/* Shared by the checks that run against a live server. */
import { PrismaClient } from "@prisma/client";

export const BASE = process.env.E2E_BASE ?? "http://localhost:3100";
export const db = new PrismaClient();
export const results: { name: string; ok: boolean; detail?: string }[] = [];

export async function check(name: string, fn: () => Promise<void | string>) {
  try {
    const d = await fn();
    results.push({ name, ok: true, detail: d || undefined });
    console.log(`PASS  ${name}${d ? ` — ${d}` : ""}`);
  } catch (e) {
    results.push({ name, ok: false, detail: (e as Error).message });
    console.log(`FAIL  ${name} — ${(e as Error).message}`);
  }
}
export function expect(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

export class Client {
  cookie = "";
  constructor(public label: string) {}
  async req(method: string, path: string, json?: unknown, headers: Record<string, string> = {}) {
    const res = await fetch(BASE + path, {
      method, redirect: "manual",
      headers: { ...(json !== undefined ? { "content-type": "application/json" } : {}), ...(this.cookie ? { cookie: this.cookie } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : undefined,
    });
    const set = res.headers.getSetCookie?.() ?? [];
    for (const c of set) if (c.startsWith("jee_session=")) this.cookie = c.split(";")[0];
    const text = await res.text();
    let body: any = text;
    try { body = JSON.parse(text); } catch { /* html */ }
    return { status: res.status, body, location: res.headers.get("location") };
  }
}

export const DAY = 86400_000;
export const approxDays = (d: Date | string | null | undefined) => (d ? Math.round((new Date(d).getTime() - Date.now()) / DAY) : NaN);
