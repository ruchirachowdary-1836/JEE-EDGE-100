"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/client";
import { normalizePhone } from "@/lib/phone";

type Details = { phone: string; className: string; school: string; city: string; state: string };
const CLASSES = ["Class 11", "Class 12", "Class 12 passed (repeater)", "Other"];

export function SettingsForms(p: { name: string; email: string; details: Details; examDate: string; presets: { label: string; date: string }[]; dailyHours: number; dailyQuestionTarget: number; reviewDays: number[]; defaultDays: number[]; onBoards: boolean; goals: { targetExam: string; prepLevel: string; advancedDate: string; main: string; advanced: string } }) {
  const router = useRouter();
  const [f, setF] = useState({ name: p.name, ...p.details, examDate: p.examDate, dailyHours: p.dailyHours, dailyQuestionTarget: p.dailyQuestionTarget, reviewDays: p.reviewDays.join(", "), onBoards: p.onBoards });
  const [g, setG] = useState(p.goals);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwMsg, setPwMsg] = useState("");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    if (f.name.trim().length < 2) return setMsg("Name must be at least 2 characters.");
    if ((f.phone.trim() || p.details.phone) && !normalizePhone(f.phone)) return setMsg("Enter a valid phone number, for example 98765 43210.");
    if (!f.examDate) return setMsg("Choose your exam date.");
    if (f.dailyHours < 1 || f.dailyHours > 14) return setMsg("Daily hours must be between 1 and 14.");
    const reviewDays = f.reviewDays.split(/[\s,]+/).filter(Boolean).map(Number);
    if (reviewDays.some((d) => !Number.isInteger(d) || d < 1 || d > 90)) return setMsg("Review gaps are whole numbers of days, for example 1, 3, 7, 15.");
    const mark = (v: string) => (v.trim() === "" ? null : Number(v));
    if ([mark(g.main), mark(g.advanced)].some((n) => n !== null && (!Number.isInteger(n) || n < 0))) return setMsg("Target scores are whole numbers. Leave them empty if you have none.");
    setBusy(true);
    try { await api("/api/profile", { method: "PATCH", body: { ...f, targetExam: g.targetExam, prepLevel: g.prepLevel, advancedDate: g.advancedDate || null, targetMainScore: mark(g.main), targetAdvancedScore: mark(g.advanced), reviewDays, phone: f.phone.trim() } }); setMsg("Saved."); router.refresh(); }
    catch (err) { setMsg((err as Error).message); } finally { setBusy(false); }
  };
  const changePw = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg("");
    if (pw.next.length < 8) return setPwMsg("New password must be at least 8 characters.");
    try { await api("/api/profile", { body: pw }); setPwMsg("Password changed."); setPw({ current: "", next: "" }); }
    catch (err) { setPwMsg((err as Error).message); }
  };

  const text = (k: keyof Details, label: string, max: number, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div><label className="label" htmlFor={`set-${k}`}>{label}</label><input id={`set-${k}`} className="input" maxLength={max} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} /></div>
  );

  return (
    <div className="space-y-6">
      <form onSubmit={save} className="card card-pad space-y-4" noValidate>
        <h2 className="h2">Profile & targets</h2>
        <div><label className="label">Name</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} /></div>
        <div><label className="label">Email</label><input className="input opacity-70" value={p.email} disabled /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("phone", "Phone", 20, { type: "tel", autoComplete: "tel" })}
          <div>
            <label className="label" htmlFor="set-className">Class</label>
            <select id="set-className" className="input" value={f.className} onChange={(e) => setF({ ...f, className: e.target.value })}>
              <option value="">Choose…</option>
              {(!f.className || CLASSES.includes(f.className) ? CLASSES : [f.className, ...CLASSES]).map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>
        {text("school", "School or coaching", 100)}
        <div className="grid gap-4 sm:grid-cols-2">
          {text("city", "City", 60, { autoComplete: "address-level2" })}
          {text("state", "State", 60, { autoComplete: "address-level1" })}
        </div>
        <p className="muted text-xs">Class, school, city and state are printed on your marksheet.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="g-exam">Preparing for</label><select id="g-exam" className="input" value={g.targetExam} onChange={(e) => setG({ ...g, targetExam: e.target.value })}><option value="BOTH">JEE Main and Advanced</option><option value="MAIN">JEE Main</option><option value="ADVANCED">JEE Advanced</option></select></div>
          <div><label className="label" htmlFor="g-level">Where you are now</label><select id="g-level" className="input" value={g.prepLevel} onChange={(e) => setG({ ...g, prepLevel: e.target.value })}><option value="BEGINNER">Beginner</option><option value="INTERMEDIATE">Intermediate</option><option value="ADVANCED">Advanced</option></select></div>
          <div><label className="label" htmlFor="g-main">Target score, JEE Main (of 300)</label><input id="g-main" className="input" inputMode="numeric" value={g.main} onChange={(e) => setG({ ...g, main: e.target.value })} /></div>
          <div><label className="label" htmlFor="g-adv">Target score, JEE Advanced</label><input id="g-adv" className="input" inputMode="numeric" value={g.advanced} onChange={(e) => setG({ ...g, advanced: e.target.value })} /></div>
          <div><label className="label" htmlFor="g-date">JEE Advanced date</label><input id="g-date" type="date" className="input" value={g.advancedDate} onChange={(e) => setG({ ...g, advancedDate: e.target.value })} /></div>
        </div>
        <div>
          <label className="label">Exam date</label>
          <div className="mb-2 flex flex-wrap gap-2">
            {p.presets.map((d) => <button type="button" key={d.date} className="btn-ghost !py-1 text-xs" onClick={() => setF({ ...f, examDate: d.date })}>{d.label}</button>)}
          </div>
          <input type="date" className="input" value={f.examDate} onChange={(e) => setF({ ...f, examDate: e.target.value })} />
          <p className="muted mt-1 text-xs">Preset dates are configured by administrators from the official schedule. Set your own shift date once your admit card is out.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Study hours per day</label><input type="number" min={1} max={14} step={0.5} className="input" value={f.dailyHours} onChange={(e) => setF({ ...f, dailyHours: Number(e.target.value) })} /></div>
          <div><label className="label">Daily question target</label><input type="number" min={5} max={400} className="input" value={f.dailyQuestionTarget} onChange={(e) => setF({ ...f, dailyQuestionTarget: Number(e.target.value) })} /></div>
        </div>
        <div>
          <label className="label" htmlFor="review-days">Review gaps, in days</label>
          <input id="review-days" className="input" value={f.reviewDays} onChange={(e) => setF({ ...f, reviewDays: e.target.value })} placeholder={p.defaultDays.join(", ")} />
          <p className="muted mt-1 text-xs">When a mistake or a revised topic comes back. Leave it empty to use {p.defaultDays.join(", ")}.</p>
        </div>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 accent-electric-500" checked={f.onBoards} onChange={(e) => setF({ ...f, onBoards: e.target.checked })} /><span><strong>Show my name on rankings</strong><span className="muted block">Other students see your first name and one initial. Turn this off to appear as “A student”.</span></span></label>
        <div className="flex items-center gap-3"><button className="btn-primary" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />} Save</button>{msg && <span className="text-sm">{msg}</span>}</div>
      </form>
      <form onSubmit={changePw} className="card card-pad space-y-4" noValidate>
        <h2 className="h2">Change password</h2>
        <div><label className="label">Current password</label><input type="password" autoComplete="current-password" className="input" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} /></div>
        <div><label className="label">New password</label><input type="password" autoComplete="new-password" className="input" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} /></div>
        <div className="flex items-center gap-3"><button className="btn-ghost">Update password</button>{pwMsg && <span className="text-sm">{pwMsg}</span>}</div>
      </form>
    </div>
  );
}
