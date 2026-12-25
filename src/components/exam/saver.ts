"use client";

import { api } from "@/lib/client";

export type Save = { questionId: string; selectedOptionId: string | null; selectedOptionIds: string[]; numericalResponse: number | null; state: string; timeDeltaSec: number; seq: number };

/**
 * Sends answers to the server and keeps them on this device until the server has them, so a lost connection or a closed
 * browser loses nothing. Each question holds one waiting save; the newest wins and unsent time is added up.
 */
export class Saver {
  private waiting: Record<string, Save>;
  private busy = false;
  private seq: number;
  private key: string;
  constructor(private attemptId: string, private onChange: (waiting: number, refused?: string) => void) {
    this.key = `jee-exam:${attemptId}`;
    this.waiting = {};
    try { this.waiting = JSON.parse(localStorage.getItem(this.key) ?? "{}"); } catch { /* private mode: memory only */ }
    // seconds since 2026: rises across reloads and devices
    this.seq = Math.floor((Date.now() - 1767225600000) / 100);
  }
  pending() { return Object.values(this.waiting); }
  private keep() { try { if (this.pending().length) localStorage.setItem(this.key, JSON.stringify(this.waiting)); else localStorage.removeItem(this.key); } catch { /* full or blocked */ } }
  add(s: Omit<Save, "seq">) {
    this.seq = Math.max(this.seq + 1, Math.floor((Date.now() - 1767225600000) / 100));
    const old = this.waiting[s.questionId];
    this.waiting[s.questionId] = { ...s, timeDeltaSec: Math.min(14_000, s.timeDeltaSec + (old?.timeDeltaSec ?? 0)), seq: this.seq };
    this.keep();
    this.onChange(this.pending().length);
    return this.flush();
  }
  async flush(): Promise<boolean> {
    if (this.busy) return false;
    this.busy = true;
    let ok = true;
    for (const s of this.pending()) {
      try { await api(`/api/exams/${this.attemptId}/response`, { method: "PUT", body: s }); }
      catch (e) {
        if (e instanceof TypeError || /server|Request failed \(5/.test((e as Error).message)) { ok = false; break; }
        this.onChange(this.pending().length, (e as Error).message);
      }
      if (this.waiting[s.questionId]?.seq === s.seq) delete this.waiting[s.questionId];
      this.keep();
    }
    this.busy = false;
    this.onChange(this.pending().length);
    return ok && !this.pending().length;
  }
  /** Waits for every answer to arrive, for up to `ms`. */
  async drain(ms = 12_000) {
    const until = Date.now() + ms;
    while (this.pending().length && Date.now() < until) { if (await this.flush()) return true; await new Promise((r) => setTimeout(r, 700)); }
    return !this.pending().length;
  }
}
