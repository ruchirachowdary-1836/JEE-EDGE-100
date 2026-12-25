"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { packs, removePack, sendWaiting } from "@/lib/offline";

/** Registers the offline page and sends answers given offline once the internet is back. */
export function OfflineSync({ userId }: { userId: string }) {
  const [msg, setMsg] = useState(""), [off, setOff] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator)
      navigator.serviceWorker.register("/sw.js").then(async () => {
        const last = Number(localStorage.getItem("jee-offline-at") ?? 0);
        if (Date.now() - last > 6 * 3600_000) { (await navigator.serviceWorker.ready).active?.postMessage("refresh"); localStorage.setItem("jee-offline-at", String(Date.now())); }
      }).catch(() => {});
    let busy = false;
    const sync = async () => {
      setOff(!navigator.onLine);
      if (busy || !navigator.onLine || !("indexedDB" in window)) return;
      busy = true;
      try {
        // chapters saved by someone else who used this browser are not shown to this student
        for (const p of await packs()) if (p.owner !== userId) await removePack(p.slug);
        const r = await sendWaiting(userId);
        if (r.sent || r.refused) setMsg([r.sent ? `${r.sent} offline ${r.sent === 1 ? "answer" : "answers"} saved to your account.` : "", r.refused ? `${r.refused} could not be saved because the question or card has changed.` : ""].filter(Boolean).join(" "));
      } catch { /* storage is blocked in this browser: there is nothing to send */ }
      busy = false;
    };
    const lost = () => setOff(true);
    void sync();
    window.addEventListener("online", sync); window.addEventListener("offline", lost);
    return () => { window.removeEventListener("online", sync); window.removeEventListener("offline", lost); };
  }, [userId]);
  if (!off && !msg) return null;
  return (
    <div role="status" className="no-print fixed inset-x-3 bottom-24 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 text-sm shadow-xl lg:bottom-6">
      <span className="flex-1">{off ? <>You are offline. <a href="/offline" className="link">Open saved chapters</a></> : msg}</span>
      {!off && <button type="button" className="btn-ghost !p-1.5" aria-label="Close" onClick={() => setMsg("")}><X size={14} /></button>}
    </div>
  );
}
