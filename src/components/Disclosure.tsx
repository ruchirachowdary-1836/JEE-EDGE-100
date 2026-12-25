"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Fold } from "@/components/motion";
import { cn } from "@/lib/utils";

export function Disclosure({ title, children, defaultOpen = false }: { title: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div>
      <button type="button" className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-electric-600 dark:text-electric-300" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id}><ChevronDown size={14} className={cn("transition-transform duration-300", open && "rotate-180")} />{title}</button>
      <Fold open={open} id={id}><div className="pt-2">{children}</div></Fold>
    </div>
  );
}
