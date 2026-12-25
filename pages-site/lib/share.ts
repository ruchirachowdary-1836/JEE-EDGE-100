"use client";
/**
 * Sends finished exams to the founder's admin dashboard, but only when the student has agreed (Student.share) and the
 * site was built with NEXT_PUBLIC_RESULTS_API. Unsent results wait in this browser and are retried on the next visit.
 */
import type { SiteQuestion } from "@site/lib/data";
import type { TestRec } from "@site/lib/progress";
import { loadStudent } from "@site/lib/student";

export const RESULTS_API = (process.env.NEXT_PUBLIC_RESULTS_API ?? "").replace(/\/$/, "");
const OUTBOX = "jee-edge-outbox-v1";
const BROWSER_KEY = "jee-edge-browser-key";
type Sendable = { ids: string[]; resp: Record<string, { opt: number | null; num: string }> };

function browserKey() {
  let k = localStorage.getItem(BROWSER_KEY);
  if (!k) { k = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem(BROWSER_KEY, k); }
  return k;
}
const read = (): object[] => { try { return JSON.parse(localStorage.getItem(OUTBOX) ?? "[]"); } catch { return []; } };
const write = (x: object[]) => localStorage.setItem(OUTBOX, JSON.stringify(x));

export function queueResult(test: Sendable, rec: TestRec, byId: Map<string, SiteQuestion>) {
  const s = loadStudent();
  if (!RESULTS_API || !s.share) return;
  try {
    write([...read(), {
      browserKey: browserKey(), consent: true, // a typo in an optional field must not cost the student the whole submission
      candidate: { name: s.name, ...s.details, email: /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s.details.email.trim()) ? s.details.email.trim() : "", phone: s.details.phone.replace(/[^0-9+ -]/g, "") },
      test: { id: rec.id, title: rec.title, kind: rec.kind, takenAt: rec.t, durationSec: rec.durationSec, usedSec: rec.usedSec, items: test.ids.map((id) => { const r = test.resp[id]; return { id, opt: r?.opt != null ? byId.get(id)?.options?.[r.opt]?.text ?? null : null, num: (r?.num ?? "").slice(0, 30), sec: rec.qTime?.[id] ?? 0 }; }) },
    }]);
    void flushResults();
  } catch { /* storage blocked: the marksheet still works */ }
}

let busy = false;
export async function flushResults() {
  if (!RESULTS_API || busy) return;
  busy = true;
  try {
    // Turning sharing off also withdraws anything that has not been sent yet.
    if (!loadStudent().share) { if (read().length) write([]); return; }
    for (let left = read(); left.length; left = read()) {
      const res = await fetch(`${RESULTS_API}/api/results`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(left[0]) });
      if (res.status === 429 || res.status >= 500) break; // try again on the next visit
      write(read().slice(1)); // stored, or refused for good
    }
  } catch { /* offline or server asleep: keep it queued */ } finally { busy = false; }
}
