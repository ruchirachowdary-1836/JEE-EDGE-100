"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/client";
import { Check } from "@/components/motion";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError("Enter a valid email address");
    setState("busy");
    try { await api("/api/auth/forgot", { body: { email } }); setState("sent"); } catch (x) { setError((x as Error).message); setState("idle"); }
  };
  if (state === "sent") return (
    <div className="text-center" role="status">
      <Check size={44} className="mx-auto mb-3 text-emerald-500" />
      <h1 className="h2">Request sent</h1>
      <p className="muted mt-2 text-sm">If this email has an account, an administrator will see your request and send you a one-time link using the contact details on the account. The link works for 24 hours.</p>
      <Link href="/login" className="btn-ghost mt-5">Back to sign in</Link>
    </div>
  );
  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div><h1 className="h2 mb-1">Forgot your password?</h1><p className="muted text-sm">Enter your account email. An administrator will send you a one-time link to set a new password.</p></div>
      <div><label className="label" htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      {error && <p role="alert" className="text-sm font-medium text-rose-500">{error}</p>}
      <button className="btn-primary w-full" disabled={state === "busy"}>{state === "busy" && <Loader2 size={16} className="animate-spin" />} Request a reset link</button>
      <p className="text-center text-sm"><Link href="/login" className="link">Back to sign in</Link></p>
    </form>
  );
}
