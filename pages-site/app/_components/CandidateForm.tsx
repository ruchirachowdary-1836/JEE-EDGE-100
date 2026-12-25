"use client";

import { useStudent, saveStudent, type Details } from "@site/lib/student";
import { RESULTS_API } from "@site/lib/share";

const REQUIRED: (keyof Details)[] = ["className", "city"];

export function useCandidateReady() {
  const s = useStudent();
  return !!s && s.name.trim().length >= 2 && REQUIRED.every((k) => s.details[k].trim());
}

/** Details printed on the marksheet. Saved as the student types. */
export function CandidateForm() {
  const s = useStudent();
  if (!s) return null;
  const set = (k: keyof Details, v: string) => saveStudent({ details: { ...s.details, [k]: v } });
  const field = (k: keyof Details, label: string, max: number, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="text-sm font-semibold">{label}<input className="input mt-1" maxLength={max} value={s.details[k]} onChange={(e) => set(k, e.target.value)} {...extra} /></label>
  );
  return (
    <fieldset className="rounded-xl border border-[var(--border)] p-4">
      <legend className="px-1 text-sm font-bold">Candidate details for your marksheet</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Full name<input className="input mt-1" maxLength={40} value={s.name} onChange={(e) => { if (e.target.value.trim()) saveStudent({ name: e.target.value }); }} autoComplete="name" /></label>
        <label className="text-sm font-semibold">Class
          <select className="input mt-1" value={s.details.className} onChange={(e) => set("className", e.target.value)}>
            <option value="">Choose…</option>{["Class 11", "Class 12", "Class 12 passed (repeater)", "Other"].map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        {field("city", "City or town", 60, { autoComplete: "address-level2" })}
        {field("state", "State (optional)", 60, { autoComplete: "address-level1" })}
        {field("school", "School or coaching (optional)", 100)}
        {RESULTS_API && s.share && field("email", "Email (optional)", 120, { type: "email", autoComplete: "email" })}
        {RESULTS_API && s.share && field("phone", "Phone (optional)", 20, { type: "tel", autoComplete: "tel" })}
      </div>
      {RESULTS_API ? (
        <label className="mt-3 flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1 accent-electric-500" checked={s.share} onChange={(e) => saveStudent({ share: e.target.checked })} />
          <span>Share these details, my answers and my marks with the founder of JEE EDGE 100, who uses them to follow students&apos; progress. If I am under 18, my parent or guardian agrees. <span className="muted">Leave this unticked and everything stays in this browser; you still get your marksheet.</span></span>
        </label>
      ) : <p className="muted mt-3 text-xs">These details stay in this browser and are printed on your marksheet.</p>}
    </fieldset>
  );
}
