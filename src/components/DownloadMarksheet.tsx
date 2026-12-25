"use client";

import { useState } from "react";
import { FileDown } from "lucide-react";
import type { ReportInput } from "@/lib/report";

/** The PDF code loads only when the button is pressed. */
export function DownloadMarksheet({ report, className = "btn-primary", label = "Download marksheet (PDF)" }: { report: ReportInput | (() => ReportInput); className?: string; label?: string }) {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  const go = async () => {
    setState("busy");
    try { (await import("@/lib/marksheet-pdf")).downloadMarksheet(typeof report === "function" ? report() : report); setState("idle"); } catch (e) { console.error(e); setState("error"); }
  };
  return <button type="button" className={className} disabled={state === "busy"} onClick={go}><FileDown size={15} /> {state === "busy" ? "Preparing…" : state === "error" ? "Could not build the PDF. Try again" : label}</button>;
}
