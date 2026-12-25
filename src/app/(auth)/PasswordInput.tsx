"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export function PasswordInput({ id, label, value, onChange, autoComplete, error }: { id: string; label: string; value: string; onChange: (v: string) => void; autoComplete: string; error?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        <input id={id} type={show ? "text" : "password"} autoComplete={autoComplete} className="input !pr-11" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} />
        <button type="button" className="muted absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-xl hover:text-[var(--text)]" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} aria-pressed={show}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
      </div>
      {error && <p id={`${id}-err`} className="mt-1 text-xs font-medium text-rose-500">{error}</p>}
    </div>
  );
}
