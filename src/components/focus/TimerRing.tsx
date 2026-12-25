import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function TimerRing({ fraction, rest, running, children, className }: { fraction: number; rest: boolean; running: boolean; children: ReactNode; className?: string }) {
  const c = 2 * Math.PI * 88, a = rest ? "#34d399" : "#4aa8ff", b = rest ? "#38bdf8" : "#8b5cf6", id = rest ? "ring-rest" : "ring-focus";
  return (
    <div className={cn("relative grid place-items-center", className)}>
      {running && <span className="breathe absolute inset-4 rounded-full opacity-60" style={{ background: `radial-gradient(closest-side, ${a}33, transparent)` }} aria-hidden />}
      <svg viewBox="0 0 200 200" className="absolute inset-0 -rotate-90 overflow-visible" aria-hidden>
        <defs><linearGradient id={id}><stop stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient></defs>
        <circle cx="100" cy="100" r="88" fill="none" strokeWidth="8" className="stroke-slate-200 dark:stroke-white/10" />
        <circle cx="100" cy="100" r="88" fill="none" strokeWidth="8" strokeLinecap="round" stroke={`url(#${id})`} strokeDasharray={c} strokeDashoffset={c * (1 - fraction)} style={{ transition: "stroke-dashoffset 0.3s linear", filter: running ? `drop-shadow(0 0 6px ${a})` : undefined }} />
      </svg>
      <div className="relative text-center">{children}</div>
    </div>
  );
}
