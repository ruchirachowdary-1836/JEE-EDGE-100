"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/client";
import { PasswordInput } from "../PasswordInput";

export default function ResetPassword() {
  const [token, setToken] = useState<string | null>(null);
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { setToken(location.hash.slice(1)); }, []);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return setError("Use at least 8 characters with a letter and a number.");
    if (pw !== again) return setError("The two passwords are different.");
    setBusy(true);
    try { await api("/api/auth/reset", { body: { token, password: pw } }); location.assign("/login?reset=1"); } catch (x) { setError((x as Error).message); setBusy(false); }
  };
  if (token === "") return <div className="text-center"><h1 className="h2">This link is incomplete</h1><p className="muted mt-2 text-sm">Open the full link you were sent, or ask for a new one.</p><Link href="/forgot-password" className="btn-primary mt-5">Ask for a new link</Link></div>;
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div><h1 className="h2 mb-1">Set a new password</h1><p className="muted text-sm">This signs you out on every device.</p></div>
      <PasswordInput id="new" label="New password" value={pw} onChange={setPw} autoComplete="new-password" />
      <PasswordInput id="again" label="New password again" value={again} onChange={setAgain} autoComplete="new-password" />
      {error && <p role="alert" className="text-sm font-medium text-rose-500">{error}</p>}
      <button className="btn-primary w-full" disabled={busy || !token}>{busy && <Loader2 size={16} className="animate-spin" />} Change password</button>
    </form>
  );
}
