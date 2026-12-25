"use client";

import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { api } from "@/lib/client";
import { Check } from "@/components/motion";

export function ContactForm({ name, email }: { name: string; email: string }) {
  const [f, setF] = useState({ name, email, message: "" });
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (f.name.trim().length < 2) return setError("Enter your name.");
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) return setError("Enter a valid email address.");
    if (f.message.trim().length < 10) return setError("Write at least 10 characters.");
    setState("busy");
    try { await api("/api/contact", { body: f }); setState("sent"); } catch (x) { setError((x as Error).message); setState("idle"); }
  };
  if (state === "sent") return <div className="card card-pad text-center" role="status"><Check size={44} className="mx-auto mb-3 text-emerald-500" /><p className="h2">Message sent</p><p className="muted mt-1 text-sm">It is now in the JEE EDGE inbox. Replies go to {f.email}.</p></div>;
  return (
    <form onSubmit={submit} className="glass card-pad space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="c-name">Name</label><input id="c-name" className="input" autoComplete="name" maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
        <div><label className="label" htmlFor="c-email">Email</label><input id="c-email" type="email" className="input" autoComplete="email" maxLength={120} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
      </div>
      <div><label className="label" htmlFor="c-msg">Message</label><textarea id="c-msg" className="input min-h-[160px]" maxLength={4000} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></div>
      {error && <p role="alert" className="text-sm font-medium text-rose-500">{error}</p>}
      <button className="btn-primary" disabled={state === "busy"}>{state === "busy" ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Send message</button>
    </form>
  );
}
