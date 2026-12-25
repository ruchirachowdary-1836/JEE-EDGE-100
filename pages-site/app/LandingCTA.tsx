"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useStudent, clearName } from "@site/lib/student";
import { RESULTS_API } from "@site/lib/share";
import { NameForm } from "./NameForm";

export function LandingCTA() {
  const s = useStudent();
  if (s === null) return <div className="h-[52px]" />;
  if (s.name) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/home" className="btn-primary !px-6 !py-3 text-base">Continue as {s.name} <ArrowRight size={16} /></Link>
        <button className="link text-sm" onClick={clearName}>Not you?</button>
      </div>
    );
  }
  return (
    <div className="max-w-lg">
      <NameForm redirect="/home" large />
      <p className="muted mt-2 text-xs">No sign-in, no email, no password. Your name and progress stay in this browser{RESULTS_API ? ", unless you choose to share your marks before an exam" : ""}.</p>
    </div>
  );
}
