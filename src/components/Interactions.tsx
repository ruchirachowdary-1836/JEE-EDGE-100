"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

const BUTTON = ".btn, .btn-primary, .btn-violet, .btn-ghost, .btn-danger";

/** A bar along the top of the window from the moment a link is clicked until its page is shown. */
function RouteBar() {
  const path = usePathname(), query = useSearchParams().toString();
  const [busy, setBusy] = useState(false);
  useEffect(() => setBusy(false), [path, query]);
  useEffect(() => {
    if (!busy) return;
    const stop = setTimeout(() => setBusy(false), 12000);
    return () => clearTimeout(stop);
  }, [busy]);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      if (!a?.href || a.target || a.hasAttribute("download")) return;
      const to = new URL(a.href);
      if (to.origin !== location.origin || to.pathname.startsWith("/api/") || to.pathname + to.search === location.pathname + location.search) return;
      setBusy(true);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return <div className={cn("route-bar no-print", busy && "busy")} aria-hidden />;
}

/** Site-wide feedback: a ripple where a button is pressed, and a soft light that follows the pointer on cards. */
export function Interactions() {
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const place = (el: HTMLElement, e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--px", `${e.clientX - r.left}px`);
      el.style.setProperty("--py", `${e.clientY - r.top}px`);
    };
    const press = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>(BUTTON) : null;
      if (!el || calm.matches || el.matches(":disabled")) return;
      place(el, e);
      el.animate([{ opacity: 0.35, transform: "translate(-50%, -50%) scale(0)" }, { opacity: 0, transform: "translate(-50%, -50%) scale(1)" }], { duration: 600, easing: "ease-out", pseudoElement: "::after" });
    };
    const move = (e: PointerEvent) => {
      const el = e.pointerType === "mouse" && e.target instanceof Element ? e.target.closest<HTMLElement>(".card-lift") : null;
      if (el) place(el, e);
    };
    document.addEventListener("pointerdown", press, { passive: true });
    document.addEventListener("pointermove", move, { passive: true });
    return () => { document.removeEventListener("pointerdown", press); document.removeEventListener("pointermove", move); };
  }, []);
  return <Suspense fallback={null}><RouteBar /></Suspense>;
}
