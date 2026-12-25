"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useStudent, clearName } from "@site/lib/student";
import { RESULTS_API, signOut } from "@site/lib/share";
import { AccountGate } from "./AccountGate";
import { NameForm } from "./NameForm";

export function LandingCTA() {
  const s = useStudent();
  if (s === null) return <div className="h-[52px]" />;
  if (s.name && (!RESULTS_API || s.token)) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/home" className="btn-primary !px-6 !py-3 text-base">Continue as {s.name} <ArrowRight size={16} /></Link>
        <button className="link text-sm" onClick={RESULTS_API ? signOut : clearName}>Not you?</button>
      </div>
    );
  }
  if (RESULTS_API) return <AccountGate />;
  return (
    <div className="max-w-lg">
      <NameForm redirect="/home" large />
      <p className="muted mt-2 text-xs">No sign-in, no email, no password. Your name and progress stay in this browser.</p>
    </div>
  );
}
