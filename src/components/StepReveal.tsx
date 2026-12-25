"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Footprints, ListChecks, RotateCcw } from "lucide-react";
import { Rich } from "@/components/Rich";
import { splitSteps } from "@/lib/steps";
import { cn } from "@/lib/utils";

/**
 * Shows everything at first, so nobody has to click to read. "Step by step" hides the later steps and
 * brings them back one at a time.
 */
export function StepReveal({ steps, className }: { steps: ReactNode[]; className?: string }) {
  const [shown, setShown] = useState<number | null>(null);
  const last = useRef<HTMLDivElement>(null);
  const n = shown ?? steps.length;
  useEffect(() => { if (shown && shown > 1) last.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [shown]);
  return (
    <div>
      <div className={cn("space-y-3", className)} aria-live={shown === null ? undefined : "polite"}>
        {steps.slice(0, n).map((s, i) => <div key={i} ref={i === n - 1 ? last : undefined} className="fade-up" style={{ "--i": shown === null ? Math.min(i, 8) : 0 } as CSSProperties}>{s}</div>)}
      </div>
      {steps.length > 1 && (
        <div className="no-print mt-3 flex flex-wrap items-center gap-2 text-xs">
          {shown === null ? <button type="button" className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setShown(1)}><Footprints size={14} /> Go step by step</button> : (
            <>
              <button type="button" className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={n <= 1} onClick={() => setShown(n - 1)}><ChevronLeft size={14} /> Previous step</button>
              <button type="button" className="btn-primary !px-3 !py-1.5 !text-xs" disabled={n >= steps.length} onClick={() => setShown(n + 1)}>Next step <ChevronRight size={14} /></button>
              <button type="button" className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setShown(null)}><ListChecks size={14} /> Reveal all</button>
              <button type="button" className="btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => setShown(1)}><RotateCcw size={14} /> Restart</button>
              <span className="muted">Step {n} of {steps.length}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function SolutionSteps({ text, className }: { text: string; className?: string }) {
  return <StepReveal className={className} steps={splitSteps(text).map((s, i) => <Rich key={i} text={s} />)} />;
}
