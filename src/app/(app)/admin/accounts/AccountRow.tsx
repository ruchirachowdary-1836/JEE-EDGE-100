"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Copy, KeyRound } from "lucide-react";
import { api } from "@/lib/client";

type Account = { id: string; name: string; email: string; phone: string; role: "STUDENT" | "ADMIN"; joined: string; askedReset: boolean; premium: boolean };

export function AccountRow({ a, self }: { a: Account; self: boolean }) {
  const router = useRouter();
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const setRole = async (role: string) => {
    if (!confirm(role === "ADMIN" ? `Make ${a.name} an administrator? They will be able to see every student's details and change all content.` : `Remove administrator access from ${a.name}?`)) return;
    setError("");
    try { await api("/api/admin/accounts", { method: "PATCH", body: { userId: a.id, role } }); router.refresh(); } catch (e) { setError((e as Error).message); }
  };
  const setTier = async (tier: string) => { setError(""); try { await api("/api/admin/access", { method: "PATCH", body: { userId: a.id, tier } }); router.refresh(); } catch (e) { setError((e as Error).message); } };
  const issue = async () => {
    setError(""); setCopied(false);
    try { const r = await api<{ path: string }>("/api/admin/accounts", { body: { userId: a.id } }); setLink(location.origin + r.path); } catch (e) { setError((e as Error).message); }
  };
  return (
    <li className="p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-56"><div className="font-semibold">{a.name}{self && <span className="muted font-normal"> (you)</span>} {a.askedReset && <span className="chip ml-1 bg-amber-500/15 text-amber-700 dark:text-amber-300">asked for a reset</span>}</div><div className="muted break-all text-xs">{a.email}{a.phone && ` · ${a.phone}`} · joined {a.joined}</div></div>
        <select className="input !w-auto" aria-label={`Role of ${a.name}`} value={a.role} disabled={self} onChange={(e) => setRole(e.target.value)}><option value="STUDENT">Student</option><option value="ADMIN">Administrator</option></select>
        {a.role === "STUDENT" && <select className="input !w-auto" aria-label={`Access of ${a.name}`} value={a.premium ? "PREMIUM" : "FREE"} onChange={(e) => setTier(e.target.value)}><option value="FREE">Free access</option><option value="PREMIUM">Premium access</option></select>}
        <button className="btn-ghost" onClick={issue}><KeyRound size={15} /> Reset link</button>
      </div>
      {link && (
        <div className="fade-up mt-3 rounded-xl bg-[var(--surface-2)] p-3 text-sm">
          <p className="mb-2">Send this link to {a.name} yourself. It works once, for 24 hours, and is shown only now.</p>
          <div className="flex gap-2"><input className="input" readOnly value={link} aria-label="Password reset link" onFocus={(e) => e.target.select()} /><button className="btn-primary shrink-0" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => setError("Could not copy. Select the link and copy it."))}><Copy size={15} /> {copied ? "Copied" : "Copy"}</button></div>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-rose-500" role="alert">{error}</p>}
    </li>
  );
}
