"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

export function ModButtons({ type, id, hidden, locked, pinned, verified, reported }: { type: "thread" | "reply"; id: string; hidden: boolean; locked?: boolean; pinned?: boolean; verified?: boolean; reported?: boolean }) {
  const router = useRouter();
  const [sure, setSure] = useState(false), [err, setErr] = useState("");
  const act = async (action: string) => { setErr(""); setSure(false); try { await api("/api/admin/moderation", { body: { type, id, action } }); router.refresh(); } catch (x) { setErr((x as Error).message); } };
  const b = (action: string, label: string) => <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => act(action)}>{label}</button>;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
      <span className="muted text-xs font-semibold">Moderate</span>
      {reported && b("keep", "Nothing wrong, keep it")}
      {hidden ? !reported && b("show", "Show again") : b("hide", "Hide")}
      {type === "thread" && !reported && <>{b(locked ? "unlock" : "lock", locked ? "Reopen" : "Close replies")}{b(pinned ? "unpin" : "pin", pinned ? "Unpin" : "Pin")}</>}
      {type === "reply" && !reported && b(verified ? "unverify" : "verify", verified ? "Remove check mark" : "Mark as checked")}
      {sure ? <><button type="button" className="btn-ghost !border-rose-500 !py-1 text-xs !text-rose-500" onClick={() => act("delete")}>Yes, delete for good</button><button type="button" className="btn-ghost !py-1 text-xs" onClick={() => setSure(false)}>No</button></> : <button type="button" className="btn-ghost !py-1 text-xs" onClick={() => setSure(true)}>Delete</button>}
      {err && <p role="alert" className="text-sm text-rose-500">{err}</p>}
    </div>
  );
}
