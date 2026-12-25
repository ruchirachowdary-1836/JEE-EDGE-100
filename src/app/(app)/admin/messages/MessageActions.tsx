"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

export function MessageActions({ id, handled }: { id: string; handled: boolean }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const run = async (fn: () => Promise<unknown>) => { setError(""); try { await fn(); router.refresh(); } catch (e) { setError((e as Error).message); } };
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button className="btn-ghost !py-1.5 text-xs" onClick={() => run(() => api("/api/admin/messages", { method: "PATCH", body: { id, handled: !handled } }))}>{handled ? "Mark as new" : "Mark as handled"}</button>
      <button className="btn-ghost !py-1.5 text-xs hover:!text-rose-500" onClick={() => { if (confirm("Delete this message?")) void run(() => api(`/api/admin/messages?id=${encodeURIComponent(id)}`, { method: "DELETE" })); }}>Delete</button>
      {error && <span className="text-sm text-rose-500" role="alert">{error}</span>}
    </div>
  );
}
