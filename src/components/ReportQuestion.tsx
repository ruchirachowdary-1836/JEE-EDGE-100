"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { api } from "@/lib/client";
import { REPORT_REASONS } from "@/lib/report-reasons";

/** Tells the administrators that something is wrong with a question. */
export function ReportQuestion({ id }: { id: string }) {
  const [open, setOpen] = useState(false), [reason, setReason] = useState("WRONG_ANSWER"), [detail, setDetail] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), [sent, setSent] = useState(false);
  const send = async () => {
    setBusy(true); setMsg("");
    try { await api(`/api/questions/${id}/report`, { body: { reason, detail } }); setSent(true); setOpen(false); setMsg("Report sent. You will get a notification when it has been checked."); }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="w-full">
      {!sent && <button type="button" className="muted inline-flex items-center gap-1.5 text-xs font-semibold hover:text-[var(--text)]" aria-expanded={open} onClick={() => setOpen(!open)}><Flag size={13} /> Report a problem with this question</button>}
      {open && <div className="fade-up mt-2 grid gap-2 rounded-xl border border-[var(--border)] p-3 sm:grid-cols-[240px_1fr_auto]">
        <select className="input" value={reason} onChange={(e) => setReason(e.target.value)} aria-label="What is wrong">{Object.entries(REPORT_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input className="input" value={detail} onChange={(e) => setDetail(e.target.value)} maxLength={1000} placeholder="Tell us more (optional)" aria-label="More about the problem" />
        <button type="button" className="btn-ghost" disabled={busy} onClick={send}>Send report</button>
      </div>}
      {msg && <p className="muted mt-1 text-xs" role="status">{msg}</p>}
    </div>
  );
}
