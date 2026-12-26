"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FileDown, IdCard as IdIcon, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { IdCardData } from "@/lib/id-card";
import { IdCardBack, IdCardFront } from "./IdCardFace";

const FACE = "absolute inset-0 [backface-visibility:hidden]";

/** The student's ID card, the shape of a bank card. It turns over, and downloads as a PDF for printing. Card is null until the class and college are known. */
export function IdCard({ card }: { card: IdCardData | null }) {
  const [back, setBack] = useState(false), [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const box = useRef<HTMLDivElement>(null);
  // the drawing rests for students who ask their device for less motion
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => box.current?.querySelectorAll("svg").forEach((s) => { if (q.matches) { s.setCurrentTime(0.6); s.pauseAnimations(); } else s.unpauseAnimations(); });
    apply(); q.addEventListener("change", apply);
    return () => q.removeEventListener("change", apply);
  }, []);
  if (!card) return (
    <div className="card card-pad flex flex-col items-start justify-center gap-3">
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-electric-500/15 text-electric-500"><IdIcon size={22} /></span>
      <div><h2 className="h2">Your ID card</h2><p className="muted mt-1 text-sm">Add your class and college to get your card and roll number.</p></div>
      <Link href="/settings" className="btn-ghost">Add my details</Link>
    </div>
  );
  const download = async () => { setState("busy"); try { await (await import("@/lib/id-card-pdf")).downloadIdCard(card); setState("idle"); } catch (e) { console.error(e); setState("error"); } };
  return (
    <section aria-label="Your ID card" className="mx-auto flex w-full max-w-[420px] flex-col justify-center">
      <div ref={box} className="cursor-pointer [container-type:inline-size] [perspective:1200px]" onClick={() => setBack(!back)}>
        <div className={cn("relative aspect-[856/540] w-full rounded-2xl transition-transform duration-700 [transform-style:preserve-3d] motion-reduce:transition-none", back && "[transform:rotateY(180deg)]")}>
          <div className={FACE} aria-hidden={back}><IdCardFront card={card} /></div>
          <div className={cn(FACE, "[transform:rotateY(180deg)]")} aria-hidden={!back}><IdCardBack /></div>
        </div>
      </div>
      <div className="mt-3 flex justify-center gap-2">
        <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={() => setBack(!back)}><RotateCw size={14} /> {back ? "See the front" : "See the back"}</button>
        <button type="button" className="btn-ghost !py-1.5 text-xs" onClick={download} disabled={state === "busy"}><FileDown size={14} /> {state === "busy" ? "Preparing…" : state === "error" ? "Could not download. Try again" : "Download"}</button>
      </div>
    </section>
  );
}
