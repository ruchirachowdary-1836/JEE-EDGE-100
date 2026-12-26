"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { api } from "@/lib/client";
import type { AdvancedPattern, ExamPattern } from "@/lib/config";

export function MockBuilder({ pattern, advanced: advanced1, advanced2, chapters }: { pattern: ExamPattern; advanced: AdvancedPattern; advanced2: AdvancedPattern; chapters: { slug: string; name: string }[] }) {
  const [paper, setPaper] = useState<"MAIN" | "ADVANCED">("MAIN");
  const [paperNo, setPaperNo] = useState<1 | 2>(1);
  const advanced = paperNo === 2 ? advanced2 : advanced1;
  const [series, setSeries] = useState("");
  const [chapterSlug, setChapter] = useState("");
  const [opens, setOpens] = useState("");
  const [closes, setCloses] = useState("");
  const [ranked, setRanked] = useState(false);
  const [proctoring, setProctoring] = useState("OPTIONAL");
  const iso = (v: string) => (v ? new Date(v).toISOString() : null);
  const router = useRouter();
  const [title, setTitle] = useState("Full Mock Test");
  const [kind, setKind] = useState<"FULL" | "CUSTOM">("FULL");
  const [duration, setDuration] = useState(pattern.durationMin);
  const [sections, setSections] = useState(pattern.sections);
  const [sources, setSources] = useState("ANY");
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const build = async () => {
    setMsg(""); setBusy(true);
    try { const r = await api<{ count: number }>("/api/admin/mocks", { body: { title, kind, durationMin: duration, sections: sections.filter((s) => paper === "ADVANCED" || s.mcq + s.numerical > 0), sources, onlyVerified, paper, paperNo, series, chapterSlug, opensAt: iso(opens), closesAt: iso(closes), ranked, proctoring } }); setMsg(`Created as draft with ${r.count} questions. Publish it from the list.`); router.refresh(); }
    catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-3 text-sm">
      <div><label className="label">Title</label><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className="label">Kind</label><select className="input" value={kind} onChange={(e) => setKind(e.target.value as "FULL" | "CUSTOM")}><option value="FULL">Full-length</option><option value="CUSTOM">Shortened</option></select></div>
        <div><label className="label">Duration (min)</label><input type="number" className="input" value={duration} onChange={(e) => setDuration(Number(e.target.value))} /></div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div><label className="label" htmlFor="mb-paper">Paper</label><select id="mb-paper" className="input" value={paper === "MAIN" ? "0" : String(paperNo)} onChange={(e) => { const v = Number(e.target.value); setPaper(v ? "ADVANCED" : "MAIN"); if (v) setPaperNo(v as 1 | 2); setDuration(v === 2 ? advanced2.durationMin : v === 1 ? advanced1.durationMin : pattern.durationMin); }}><option value="0">JEE Main</option><option value="1">JEE Advanced Paper 1</option><option value="2">JEE Advanced Paper 2</option></select></div>
        <div><label className="label" htmlFor="mb-series">Series</label><select id="mb-series" className="input" value={series} onChange={(e) => setSeries(e.target.value)}><option value="">None</option><option value="DAILY">Daily</option><option value="WEEKLY">Weekly</option><option value="FULL">Full-length</option><option value="SUBJECT">Subject</option><option value="CHAPTER">Chapter</option></select></div>
        <div><label className="label" htmlFor="mb-opens">Opens</label><input id="mb-opens" type="datetime-local" className="input" value={opens} onChange={(e) => setOpens(e.target.value)} /></div>
        <div><label className="label" htmlFor="mb-closes">Closes</label><input id="mb-closes" type="datetime-local" className="input" value={closes} onChange={(e) => setCloses(e.target.value)} /></div>
      </div>
      <div><label className="label" htmlFor="mb-chapter">Chapter</label><select id="mb-chapter" className="input" value={chapterSlug} onChange={(e) => setChapter(e.target.value)}><option value="">All chapters</option>{chapters.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></div>
      {paper === "ADVANCED" ? <p className="muted text-xs">Per subject: {advanced.perSubject.MCQ} single correct, {advanced.perSubject.MULTIPLE} multiple correct, {advanced.perSubject.NUMERICAL} numerical, {advanced.perSubject.MATCH} matching. Change this in Exam configuration.</p> : sections.map((s, i) => (
        <div key={s.subject} className="grid grid-cols-3 items-end gap-2">
          <div className="pb-2 font-semibold capitalize">{s.subject}</div>
          <div><label className="label">MCQ</label><input type="number" className="input" value={s.mcq} onChange={(e) => setSections(sections.map((x, j) => (j === i ? { ...x, mcq: Number(e.target.value) } : x)))} /></div>
          <div><label className="label">Numerical</label><input type="number" className="input" value={s.numerical} onChange={(e) => setSections(sections.map((x, j) => (j === i ? { ...x, numerical: Number(e.target.value) } : x)))} /></div>
        </div>
      ))}
      <div><label className="label">Question source</label><select className="input" value={sources} onChange={(e) => setSources(e.target.value)}><option value="ANY">PYQ + practice</option><option value="PYQ">PYQ only</option><option value="PRACTICE">Practice only</option></select></div>
      <label className="flex items-center gap-2"><input type="checkbox" className="accent-violet-500" checked={onlyVerified} onChange={(e) => setOnlyVerified(e.target.checked)} /> Only verified questions</label>
      <label className="flex items-center gap-2"><input type="checkbox" className="accent-violet-500" checked={ranked} onChange={(e) => setRanked(e.target.checked)} /> Show a ranking</label>
      <div><label className="label" htmlFor="mb-cam">Camera check</label><select id="mb-cam" className="input" value={proctoring} onChange={(e) => setProctoring(e.target.value)}><option value="OFF">Not offered</option><option value="OPTIONAL">Student&apos;s choice</option><option value="REQUIRED">Needed to be ranked</option></select></div>
      <button className="btn-violet w-full" onClick={build} disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />} Assemble from bank</button>
      {msg && <p className="text-xs">{msg}</p>}
      <p className="muted text-xs">Marking scheme comes from Exam configuration ({pattern.marks.correct} / {pattern.marks.incorrectMcq} / {pattern.marks.incorrectNumerical}).</p>
    </div>
  );
}

export function DeleteMock({ id }: { id: string }) {
  const router = useRouter();
  return (
    <button className="muted hover:text-rose-500" aria-label="Delete mock" onClick={async () => {
      if (!confirm("Delete this mock test? This cannot be undone.")) return;
      try { await api(`/api/admin/mocks?id=${encodeURIComponent(id)}`, { method: "DELETE" }); router.refresh(); } catch (e) { alert((e as Error).message); }
    }}><Trash2 size={15} /></button>
  );
}
