"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { GraduationCap, Loader2, ShieldCheck } from "lucide-react";
import { api } from "@/lib/client";
import { normalizePhone } from "@/lib/phone";
import { cn, safeNext } from "@/lib/utils";
import { PasswordInput } from "./PasswordInput";

export function AuthForm({ mode, as = "STUDENT" }: { mode: "login" | "register"; as?: "STUDENT" | "ADMIN" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [remember, setRemember] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const admin = as === "ADMIN";

  const validate = () => {
    const e: Record<string, string> = {};
    if (mode === "register" && form.name.trim().length < 2) e.name = "Name must be at least 2 characters";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = "Enter a valid email address";
    if (mode === "register" && !normalizePhone(form.phone)) e.phone = "Enter a valid phone number, for example 98765 43210";
    if (mode === "register") {
      if (form.password.length < 8) e.password = "At least 8 characters";
      else if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) e.password = "Use at least one letter and one number";
    } else if (!form.password) e.password = "Enter your password";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError("");
    if (!validate()) return;
    setBusy(true);
    try {
      await api(`/api/auth/${mode}`, { body: mode === "login" ? { email: form.email, password: form.password, as, remember } : form });
      router.push(safeNext(params.get("next")) ?? (admin ? "/admin" : "/dashboard"));
      router.refresh();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  const field = (key: "name" | "email" | "phone", label: string, type: string, auto: string) => (
    <div>
      <label className="label" htmlFor={key}>{label}</label>
      <input id={key} type={type} autoComplete={auto} className="input" value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? `${key}-err` : undefined} />
      {errors[key] && <p id={`${key}-err`} className="mt-1 text-xs font-medium text-rose-500">{errors[key]}</p>}
    </div>
  );

  return (
    <>
      {mode === "login" && (
        <nav className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-1 text-sm font-semibold" aria-label="Choose how to sign in">
          <Link href="/login" aria-current={admin ? undefined : "page"} className={cn("flex items-center justify-center gap-2 rounded-lg px-3 py-2 transition", admin ? "muted hover:text-[var(--text)]" : "bg-electric-600 text-white")}><GraduationCap size={16} /> Student</Link>
          <Link href="/admin/login" aria-current={admin ? "page" : undefined} className={cn("flex items-center justify-center gap-2 rounded-lg px-3 py-2 transition", admin ? "bg-violet-600 text-white" : "muted hover:text-[var(--text)]")}><ShieldCheck size={16} /> Admin</Link>
        </nav>
      )}
      <h1 className="h2 mb-1">{mode === "register" ? "Create your account" : admin ? "Admin sign-in" : "Welcome back"}</h1>
      <p className="muted mb-5 text-sm">{mode === "register" ? "Your progress, plan and mistake notebook are saved to your account." : admin ? "For JEE EDGE administrators only." : "Sign in to continue your preparation."}</p>
      {params.get("expired") && <p className="mb-4 rounded-xl bg-amber-500/10 px-3 py-2 text-sm" role="status">Your session has ended. Sign in to carry on where you were.</p>}
      {params.get("reset") && <p className="mb-4 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm" role="status">Password changed. Sign in with the new one.</p>}
      <form onSubmit={submit} className="space-y-4" noValidate>
        {mode === "register" && field("name", "Full name", "text", "name")}
        {field("email", "Email", "email", "email")}
        {mode === "register" && field("phone", "Phone number", "tel", "tel")}
        <PasswordInput id="password" label="Password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} autoComplete={mode === "login" ? "current-password" : "new-password"} error={errors.password} />
        {mode === "login" && (
          <div className="flex items-center justify-between gap-3 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-electric-500" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember me</label>
            <Link href="/forgot-password" className="link">Forgot password?</Link>
          </div>
        )}
        {error && <div role="alert" className="shake rounded-xl bg-rose-500/10 px-3 py-2 text-sm font-medium text-rose-600 dark:text-rose-300">{error}</div>}
        <button className={cn("w-full", admin ? "btn-violet !bg-violet-600 hover:!bg-violet-700" : "btn-primary")} disabled={busy}>
          {busy && <Loader2 size={16} className="animate-spin" />}
          {mode === "login" ? "Sign in" : "Create account"}
        </button>
        {!admin && (
          <p className="muted text-center text-sm">
            {mode === "login" ? <>New here? <Link className="link" href="/register">Create an account</Link></> : <>Already registered? <Link className="link" href="/login">Sign in</Link></>}
          </p>
        )}
      </form>
    </>
  );
}
