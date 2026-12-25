"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

export function SampleButton({ present }: { present: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const router = useRouter();
  const go = async () => {
    setBusy(true); setErr("");
    try { await api("/api/admin/sample", { method: present ? "DELETE" : "POST" }); router.refresh(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  };
  return <><button type="button" className="btn-ghost" disabled={busy} onClick={go}>{busy ? "Working…" : present ? "Remove sample students" : "Add sample students"}</button>{err && <span className="text-sm text-rose-500" role="alert">{err}</span>}</>;
}
