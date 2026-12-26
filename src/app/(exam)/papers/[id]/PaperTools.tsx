"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, Printer, RefreshCw } from "lucide-react";
import { api } from "@/lib/client";

export function PaperBar({ back, answers, mayAnswer }: { back: string; answers: boolean; mayAnswer: boolean }) {
  const path = usePathname();
  return (
    <div className="no-print mb-4 flex flex-wrap items-center gap-2">
      <Link href={back} className="btn-ghost"><ArrowLeft size={15} /> Back</Link>
      <span className="flex-1" />
      {mayAnswer && <Link href={answers ? path : `${path}?answers=1`} className="btn-ghost" scroll={false}>{answers ? "Hide answers" : "Show answers"}</Link>}
      <button type="button" className="btn-primary" onClick={() => window.print()}><Printer size={15} /> Print or save as PDF</button>
    </div>
  );
}

export function SwapButton({ id, questionId, chapter }: { id: string; questionId: string; chapter: string }) {
  const router = useRouter(), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const swap = async () => { setBusy(true); setErr(""); try { await api("/api/admin/timetable", { body: { action: "swap", id, questionId } }); router.refresh(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); } };
  return <p className="no-print mt-2 flex flex-wrap items-center gap-2 font-sans text-xs text-[#5f6373]">{chapter}<button type="button" onClick={swap} disabled={busy} className="inline-flex items-center gap-1 rounded-md border border-[#d0cabc] bg-white px-2 py-1 font-semibold text-[#8c2f1b] hover:bg-[#faf6ec]"><RefreshCw size={12} className={busy ? "animate-spin" : ""} /> Change question</button>{err && <span role="alert" className="text-rose-700">{err}</span>}</p>;
}
