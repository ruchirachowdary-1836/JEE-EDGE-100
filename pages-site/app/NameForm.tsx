"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { setName } from "@site/lib/student";

/** No account, no password: just a name, kept in this browser. */
export function NameForm({ redirect, large }: { redirect?: string; large?: boolean }) {
  const [name, setValue] = useState("");
  const [err, setErr] = useState("");
  const router = useRouter();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 2) return setErr("Please enter at least 2 characters.");
    setName(n);
    if (redirect) router.push(redirect);
  };
  return (
    <form onSubmit={submit} className="w-full">
      <div className={large ? "flex flex-col gap-2 sm:flex-row" : "flex gap-2"}>
        <input
          className={large ? "input !py-3 text-base sm:flex-1" : "input flex-1"}
          placeholder="Your name"
          aria-label="Your name"
          autoComplete="given-name"
          maxLength={40}
          value={name}
          onChange={(e) => { setValue(e.target.value); setErr(""); }}
          autoFocus={!large}
        />
        <button type="submit" className={large ? "btn-primary !px-6 !py-3 text-base" : "btn-primary"}>Continue <ArrowRight size={16} /></button>
      </div>
      {err && <p className="mt-2 text-sm text-rose-500">{err}</p>}
    </form>
  );
}
