"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts up to the value when it first appears, and from the old value when it changes. */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    const a = from.current;
    from.current = value;
    if (still() || a === value) { setShown(value); return; }
    const t0 = performance.now();
    let id = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 900);
      setShown(Math.round(a + (value - a) * (1 - (1 - p) ** 3)));
      if (p < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    // a hidden tab gets no frames; make sure the real number is there anyway
    const safety = setTimeout(() => setShown(value), 1200);
    return () => { cancelAnimationFrame(id); clearTimeout(safety); };
  }, [value]);
  return <span className="tabular-nums"><span aria-hidden>{shown.toLocaleString("en-IN")}{suffix}</span><span className="sr-only">{value.toLocaleString("en-IN")}{suffix}</span></span>;
}

/** Fades content in as it scrolls into view. Without JavaScript it is simply visible. */
export function Reveal({ children, className, i = 0 }: { children: ReactNode; className?: string; i?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || still() || el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add("reveal");
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add("seen"); obs.disconnect(); } }, { rootMargin: "0px 0px -8% 0px" });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return <div ref={ref} className={className} style={{ "--i": i } as CSSProperties}>{children}</div>;
}

const COLORS = ["#2b8cff", "#8b5cf6", "#34d399", "#f59e0b", "#f472b6"];
export function Confetti() {
  return (
    <div className="pointer-events-none absolute inset-0 z-10" aria-hidden>
      {Array.from({ length: 36 }, (_, i) => {
        const a = (i / 36) * Math.PI * 2, d = 120 + ((i * 53) % 150);
        return <span key={i} className="confetti" style={{ background: COLORS[i % 5], "--x": `${Math.cos(a) * d}px`, "--y": `${Math.sin(a) * d + 90}px`, "--r": `${(i * 97) % 720}deg`, animationDelay: `${(i % 6) * 40}ms` } as CSSProperties} />;
      })}
    </div>
  );
}

/** A tick that draws itself. */
export function Check({ size = 20, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={cn("shrink-0", className)} aria-hidden>
      <circle cx="12" cy="12" r="10" pathLength={1} className="draw" /><path d="m7.5 12.5 3 3 6-6.5" pathLength={1} className="draw" style={{ animationDelay: "0.35s" }} />
    </svg>
  );
}

/** Panel that opens to the height of its content. Closed content stays in the page but cannot be focused. */
export function Fold({ open, id, children }: { open: boolean; id?: string; children: ReactNode }) {
  return <div id={id} className={cn("fold", open && "open")}><div>{children}</div></div>;
}
