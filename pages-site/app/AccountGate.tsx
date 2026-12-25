"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { normalizePhone } from "@/lib/phone";
import { createAccount, RESULTS_API, signIn, usedByAccount } from "@site/lib/share";
import { loadStudent } from "@site/lib/student";

export const CLASSES = ["Class 11", "Class 12", "Class 12 passed (repeater)", "Other"];

const BLANK = { name: "", email: "", phone: "", className: "", city: "", state: "", school: "", consent: false };

/** Name, email and phone. A known student goes straight in; anyone else continues to the create-account page. */
export function AccountGate() {
  const [f, setF] = useState(() => { if (usedByAccount()) return { ...BLANK }; // the next person must not see or reuse the last student's details
    const s = loadStudent(); return { ...BLANK, name: s.name, ...s.details }; });
  const [step, setStep] = useState<"enter" | "create">("enter");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f, v: string | boolean) => { setF({ ...f, [k]: v }); setErr(""); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.name.trim().length < 2) return setErr("Enter your full name.");
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email.trim())) return setErr("Enter a valid email address.");
    if (!normalizePhone(f.phone)) return setErr("Enter a valid phone number, for example 98765 43210.");
    if (step === "create" && (!f.className || !f.city.trim())) return setErr("Choose your class and enter your city.");
    if (step === "create" && !f.consent) return setErr("Tick the box to agree before creating your account.");
    setBusy(true); setErr("");
    try {
      if (step === "create") await createAccount(f);
      else if (!(await signIn(f))) { setStep("create"); setBusy(false); }
    } catch (x) { setErr((x as Error).message); setBusy(false); }
  };
  const input = (k: "name" | "email" | "phone" | "city" | "state" | "school", label: string, extra: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="block text-sm font-semibold">{label}<input className="input mt-1" value={f[k]} onChange={(e) => set(k, e.target.value)} {...extra} /></label>
  );
  return (
    <form onSubmit={submit} className="card card-pad w-full max-w-lg space-y-4 text-left" noValidate>
      <div>
        <h2 className="h2">{step === "enter" ? "Enter your details to continue" : "Create your account"}</h2>
        <p className="muted mt-1 text-sm">{step === "enter" ? "Signed up before? Use the same email and phone number and you go straight in. New students create a free account next." : "There is no account with this email yet. Check your details and fill in the rest."}</p>
      </div>
      {input("name", "Full name", { maxLength: 60, autoComplete: "name" })}
      {input("email", "Email", { type: "email", maxLength: 120, autoComplete: "email" })}
      {input("phone", "Phone number", { type: "tel", maxLength: 20, autoComplete: "tel" })}
      {step === "create" && <>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Class<select className="input mt-1" value={f.className} onChange={(e) => set("className", e.target.value)}><option value="">Choose…</option>{CLASSES.map((c) => <option key={c}>{c}</option>)}</select></label>
          {input("city", "City or town", { maxLength: 60, autoComplete: "address-level2" })}
          {input("state", "State (optional)", { maxLength: 60, autoComplete: "address-level1" })}
          {input("school", "School or coaching (optional)", { maxLength: 100 })}
        </div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-electric-500" checked={f.consent} onChange={(e) => set("consent", e.target.checked)} />
          <span>I agree that JEE EDGE 100 stores these details with my exam answers and marks, and that its founder can see them. If I am under 18, my parent or guardian agrees too.</span></label>
      </>}
      {err && <p className="text-sm font-medium text-rose-500" role="alert">{err}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary !px-6" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{step === "enter" ? "Continue" : "Create account"} {!busy && <ArrowRight size={16} />}</button>
        {step === "create" && <button type="button" className="btn-ghost" onClick={() => { setStep("enter"); setErr(""); }}><ArrowLeft size={15} /> Back</button>}
        {step === "enter" && <a className="link ml-auto text-xs" href={`${RESULTS_API}/login`}>Admin sign in</a>}
      </div>
      {busy && <p className="muted text-xs">The server can take up to a minute to answer if nobody has used it for a while.</p>}
    </form>
  );
}
