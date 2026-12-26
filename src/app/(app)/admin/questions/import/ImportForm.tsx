"use client";

import { useState } from "react";
import { Loader2, Upload } from "lucide-react";
import { api } from "@/lib/client";
import { COLUMNS, parseCsv, parseXlsx, rowsToQuestions } from "@/lib/sheet";

const SAMPLE = [COLUMNS.join(","), "PRACTICE,MCQ,kinematics,projectile-motion,2,EASY,A ball is thrown at $20$ m/s at $30^\\circ$. What is its time of flight? Take $g = 10$ m/s$^2$.,1 s,2 s,3 s,4 s,B,Uses half the time.,Correct.,Not 2u sin θ/g.,Forgets sin θ.,,,$T = 2u\\sin\\theta/g = 2(20)(0.5)/10 = 2$ s.,Projectile motion,$T = 2u\\sin\\theta/g$,The launch and landing heights are equal.,,Using the time to the top.,60,,,,,,,,"].join("\r\n");

export function ImportForm({ example }: { example: string }) {
  const [text, setText] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [copies, setCopies] = useState(false);
  const read = async (file: File) => {
    setMsg("");
    try {
      if (/\.json$/i.test(file.name)) return setText(await file.text());
      if (file.size > 10_000_000) throw new Error("Files can be up to 10 MB.");
      const rows = /\.xlsx$/i.test(file.name) ? parseXlsx(new Uint8Array(await file.arrayBuffer())) : parseCsv(await file.text());
      const questions = rowsToQuestions(rows);
      setText(JSON.stringify({ questions }, null, 2)); setMsg(`Read ${questions.length} ${questions.length === 1 ? "question" : "questions"} from ${file.name}. Look through them below, then import.`);
    } catch (e) { setMsg((e as Error).message); }
  };
  const submit = async () => {
    setMsg("");
    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch { return setMsg("Invalid JSON."); }
    const payload = { ...(Array.isArray(parsed) ? { questions: parsed } : (parsed as object)), allowCopies: copies };
    setBusy(true);
    try { const r = await api<{ imported: number }>("/api/admin/questions", { body: payload }); setMsg(`Imported ${r.imported} question(s) as draft. Review and publish them from the Questions list.`); setText(""); }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
      <div className="card card-pad space-y-3">
        <label className="btn-ghost w-fit cursor-pointer"><Upload size={16} /> Choose a file (.xlsx, .csv or .json)<input type="file" accept=".xlsx,.csv,.json" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void read(file); }} /></label>
        <a className="link block w-fit text-sm" download="jee-edge-questions.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent("\ufeff" + SAMPLE)}`}>Download a sample sheet with the right columns</a>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={copies} onChange={(e) => setCopies(e.target.checked)} /> Import even if some look like questions I already have</label>
        <textarea className="input min-h-[360px] font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste JSON here" spellCheck={false} />
        <button className="btn-violet" onClick={submit} disabled={busy || !text.trim()}>{busy && <Loader2 size={16} className="animate-spin" />} Validate & import</button>
        {msg && <pre className="whitespace-pre-wrap rounded-xl bg-[var(--surface-2)] p-3 text-xs">{msg}</pre>}
      </div>
      <div className="card card-pad">
        <div className="label">Format</div>
        <pre className="max-h-[480px] overflow-auto rounded-xl bg-[var(--surface-2)] p-3 text-[11px]">{example}</pre>
        <p className="muted mt-2 text-xs">Practice questions use <code>&quot;source&quot;: &quot;PRACTICE&quot;</code> and need a <code>level</code> (1–5). Numericals use <code>&quot;type&quot;: &quot;NUMERICAL&quot;</code>, <code>numericalAnswer</code> and optional <code>numericalTolerance</code>. Optional for any question: <code>exam</code> (MAIN, ADVANCED or BOTH), and <code>passageTitle</code> with <code>passageBody</code> for paragraph-based sets.</p>
      </div>
    </div>
  );
}
