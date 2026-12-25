"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

export function ReviewForm({ attemptId, result, note: initial, ranked }: { attemptId: string; result: string | null; note: string; ranked: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState(initial);
  const [msg, setMsg] = useState("");
  const save = async (r: "CLEARED" | "UPHELD") => {
    setMsg("");
    try { await api("/api/admin/proctor", { body: { attemptId, result: r, note } }); setMsg("Saved."); router.refresh(); } catch (e) { setMsg((e as Error).message); }
  };
  return (
    <div className="space-y-3 text-sm">
      {result && <p>Decided: <strong>{result === "CLEARED" ? "cleared" : "removed from the ranking"}</strong>. You can change it.</p>}
      <div><label className="label" htmlFor="review-note">Note</label><textarea id="review-note" className="input min-h-24" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} /></div>
      <div className="flex flex-wrap gap-2"><button className="btn-primary" onClick={() => save("CLEARED")}>Clear it</button><button className="btn-ghost" onClick={() => save("UPHELD")}>{ranked ? "Remove from ranking" : "Mark as not valid"}</button></div>
      <p className="muted text-xs">Marks never change. The student keeps the result and the solutions.</p>
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
