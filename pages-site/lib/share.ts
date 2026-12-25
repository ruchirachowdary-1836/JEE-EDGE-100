"use client";
/**
 * Student accounts and marks of the public site. Both live in the full app, so they are active only when the site was
 * built with NEXT_PUBLIC_RESULTS_API; without it the site asks for a name only and everything stays in the browser.
 * Finished exams wait in this browser until the server has stored them.
 */
import type { SiteQuestion } from "@site/lib/data";
import type { TestRec } from "@site/lib/progress";
import { loadStudent, saveStudent, type Details } from "@site/lib/student";

export const RESULTS_API = (process.env.NEXT_PUBLIC_RESULTS_API ?? "").replace(/\/$/, "");
const OUTBOX = "jee-edge-outbox-v1";
type Sendable = { ids: string[]; resp: Record<string, { opt: number | null; num: string }> };

async function post(path: string, body: object) {
  const res = await fetch(`${RESULTS_API}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: res.status, data: (await res.json().catch(() => ({}))) as { error?: string; found?: boolean; token?: string; name?: string } };
}

// ---------- Accounts ----------
export type Entry = { name: string; email: string; phone: string };
export type NewAccount = Entry & Pick<Details, "className" | "city" | "state" | "school"> & { consent: boolean };

async function call(path: string, body: object) {
  let r;
  try { r = await post(path, body); } catch { throw new Error("Could not reach the server. Check your connection and try again."); }
  if (r.status !== 200) throw new Error(r.data.error ?? "Something went wrong. Please try again.");
  return r.data;
}

/** true: signed in. false: there is no account with this email yet. */
export async function signIn(e: Entry): Promise<boolean> {
  const r = await call("/api/site/login", e);
  if (!r.found) return false;
  enter(r.token!, r.name!, { email: e.email, phone: e.phone });
  return true;
}
export async function createAccount(a: NewAccount) {
  const r = await call("/api/site/register", a);
  const { className, city, state, school, email, phone } = a;
  enter(r.token!, r.name!, { className, city, state, school, email, phone });
}
export function signOut() {
  const { token } = loadStudent();
  if (token) void post("/api/site/logout", { token }).catch(() => {});
  saveStudent({ token: "" });
}

const OWNER = "jee-edge-owner", SAVED = "jee-edge-saved:";
/** Has any account been used in this browser? */
export const usedByAccount = () => { try { return localStorage.getItem(OWNER) !== null; } catch { return false; } };
/** On a shared computer each account keeps its own progress: the last student's data is put aside, not mixed in. */
function enter(token: string, name: string, details: Partial<Details>) {
  const me = details.email!.trim().toLowerCase();
  const owner = localStorage.getItem(OWNER);
  const s = loadStudent();
  let current = s;
  if (owner && owner !== me) {
    const mine = Object.keys(localStorage).filter((k) => k.startsWith("jee-edge-") && k !== OWNER && !k.startsWith(SAVED));
    localStorage.setItem(SAVED + owner, JSON.stringify(Object.fromEntries(mine.map((k) => [k, localStorage.getItem(k)]))));
    mine.forEach((k) => localStorage.removeItem(k));
    const back = JSON.parse(localStorage.getItem(SAVED + me) ?? "{}") as Record<string, string>;
    Object.entries(back).forEach(([k, v]) => localStorage.setItem(k, v));
    localStorage.removeItem(SAVED + me);
    current = loadStudent(true);
  }
  localStorage.setItem(OWNER, me);
  saveStudent({ token, name, joinedAt: current.joinedAt || Date.now(), details: { ...current.details, ...details, email: me } });
  // a full page load, so that nothing of the previous student stays in memory
  window.location.assign(`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/home/`);
}

// ---------- Marks ----------
const read = (): object[] => { try { return JSON.parse(localStorage.getItem(OUTBOX) ?? "[]"); } catch { return []; } };
const write = (x: object[]) => localStorage.setItem(OUTBOX, JSON.stringify(x));

export function queueResult(test: Sendable, rec: TestRec, byId: Map<string, SiteQuestion>) {
  const s = loadStudent();
  if (!RESULTS_API || !s.token) return;
  const { className, school, city, state } = s.details;
  try {
    write([...read(), {
      candidate: { className, school, city, state },
      test: { id: rec.id, title: rec.title, kind: rec.kind, takenAt: rec.t, durationSec: rec.durationSec, usedSec: rec.usedSec, items: test.ids.map((id) => { const r = test.resp[id]; return { id, opt: r?.opt != null ? byId.get(id)?.options?.[r.opt]?.text ?? null : null, num: (r?.num ?? "").slice(0, 30), sec: rec.qTime?.[id] ?? 0 }; }) },
    }]);
    void flushResults();
  } catch { /* storage blocked: the marksheet still works */ }
}

let busy = false;
export async function flushResults() {
  const { token } = loadStudent();
  if (!RESULTS_API || !token || busy) return;
  busy = true;
  try {
    for (let left = read(); left.length; left = read()) {
      const { status } = await post("/api/results", { token, ...left[0] });
      if (status === 401) { saveStudent({ token: "" }); break; } // account removed or signed out: ask to sign in, keep the marks
      if (status === 429 || status >= 500) break; // try again on the next visit
      write(read().slice(1)); // stored, or refused for good
    }
  } catch { /* offline or server asleep: keep it queued */ } finally { busy = false; }
}
