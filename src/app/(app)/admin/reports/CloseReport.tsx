"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

export function CloseReport({ id }: { id: string }) {
  const router = useRouter(), [text, setText] = useState(""), [hide, setHide] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const close = async (status: "FIXED" | "DECLINED") => { setBusy(true); setErr(""); try { await api("/api/admin/reports", { method: "PATCH", body: { questionId: id, status, response: text, unpublish: hide } }); router.refresh(); } catch (e) { setErr((e as Error).message); setBusy(false); } };
  return (
    <div className="mt-3 space-y-2">
      <input className="input" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder="Reply to the students (optional)" aria-label="Reply to the students" />
      <div className="flex flex-wrap items-center gap-2"><button className="btn-primary" disabled={busy} onClick={() => close("FIXED")}>It is corrected</button><button className="btn-ghost" disabled={busy} onClick={() => close("DECLINED")}>No mistake found</button><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} /> Also unpublish the question</label></div>
      {err && <p className="text-sm text-rose-500" role="alert">{err}</p>}
    </div>
  );
}
