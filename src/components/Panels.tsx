"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { motion, MotionConfig } from "framer-motion";
import { cn } from "@/lib/utils";

export type Panel = { key: string; label: string; count?: number; color?: string; content: ReactNode };

/** Tabs that show one part of a page at a time. The open tab is kept in the address, so Back returns to it. */
export function Panels({ panels, label, initial }: { panels: Panel[]; label: string; initial?: string }) {
  const id = useId();
  const [active, setActive] = useState(initial ?? panels[0]?.key);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const key = decodeURIComponent(location.hash.slice(1));
    if (panels.some((p) => p.key === key)) setActive(key);
    // only on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const pick = (key: string) => { setActive(key); history.replaceState(null, "", `#${key}`); };
  const onKey = (e: KeyboardEvent) => {
    const i = panels.findIndex((p) => p.key === active), n = panels.length;
    const to = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    pick(panels[to].key);
    list.current?.querySelectorAll<HTMLElement>("[role=tab]")[to]?.focus();
  };
  return (
    <MotionConfig reducedMotion="user">
      <div ref={list} role="tablist" aria-label={label} onKeyDown={onKey} className="no-print mb-5 flex gap-1 overflow-x-auto [scrollbar-width:none] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1">
        {panels.map((p) => {
          const on = p.key === active;
          return (
            <button key={p.key} type="button" role="tab" id={`${id}-t-${p.key}`} aria-selected={on} aria-controls={`${id}-p-${p.key}`} tabIndex={on ? 0 : -1} onClick={() => pick(p.key)}
              className={cn("relative flex-1 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm sm:px-4 font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-electric-400", on ? "text-white" : "muted hover:text-[var(--text)]")}>
              {on && <motion.span layoutId={`${id}-pill`} className="absolute inset-0 rounded-xl bg-electric-600" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="relative inline-flex items-center gap-2">
                {p.color && <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />}
                {p.label}{p.count !== undefined && <span className="text-xs opacity-80">{p.count}</span>}
              </span>
            </button>
          );
        })}
      </div>
      {panels.map((p) => (
        <div key={p.key} role="tabpanel" id={`${id}-p-${p.key}`} aria-labelledby={`${id}-t-${p.key}`} hidden={p.key !== active}><div className="fade-up">{p.content}</div></div>
      ))}
    </MotionConfig>
  );
}
