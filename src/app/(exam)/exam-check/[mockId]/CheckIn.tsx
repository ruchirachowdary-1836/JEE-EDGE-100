"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Check, Loader2, Maximize, PlayCircle, X } from "lucide-react";
import { api } from "@/lib/client";
import type { ProctorRules } from "@/lib/config";
import type { PaperMarks, QType } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import { canFullscreen, closeCamera, countFaces, enterFullscreen, leaveFullscreen, openCamera } from "@/components/exam/camera";

const TYPES: Record<QType, string> = { MCQ: "One correct option", MULTIPLE: "One or more correct options", MATCH: "Match the lists", NUMERICAL: "Type a number" };
const RANK = { yes: "This attempt counts in the ranking.", again: "You have taken this test before, so this attempt does not count in the ranking.", closed: "The ranking is closed. You can still take the test for practice.", admin: "Administrator attempts are left out of the ranking.", no: "" };

export function CheckIn({ mockId, title, minutes, counts, pattern, proctoring, rules, ranked }: {
  mockId: string; title: string; minutes: number; counts: Record<string, number>; pattern: PaperMarks; proctoring: "OFF" | "OPTIONAL" | "REQUIRED"; rules: ProctorRules; ranked: keyof typeof RANK;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"practice" | "checked">(proctoring === "REQUIRED" ? "checked" : "practice");
  const [cam, setCam] = useState<"idle" | "asking" | "on" | "failed">("idle");
  const [camError, setCamError] = useState("");
  const [faces, setFaces] = useState<number | null | "off">(null);
  const [consent, setConsent] = useState(false);
  const [pictures, setPictures] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [fsOk, setFsOk] = useState(true);
  const video = useRef<HTMLVideoElement>(null);
  const going = useRef(false);

  useEffect(() => { setFsOk(canFullscreen()); return () => { if (!going.current) closeCamera(); }; }, []);
  useEffect(() => { if (mode === "practice") { closeCamera(); setCam("idle"); setFaces(null); } }, [mode]);

  const testCamera = async () => {
    setCam("asking"); setCamError("");
    try {
      const s = await openCamera();
      setCam("on");
      if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}); }
      if (rules.faceCheck && video.current) {
        await new Promise((r) => setTimeout(r, 600));
        setFaces((await countFaces(video.current)) ?? "off");
      }
    } catch (e) { setCam("failed"); setCamError((e as Error).message); }
  };

  const checked = mode === "checked";
  const can = ready && (!checked || (cam === "on" && consent && fsOk));
  const start = async () => {
    setBusy(true); setErr("");
    try {
      // full screen must be asked for right after the click
      if (fsOk) { try { await enterFullscreen(); } catch { if (checked) throw new Error("The browser did not open the full screen. A camera-checked test needs it. Try again, or choose practice."); } }
      if (checked && !document.fullscreenElement) throw new Error("The full screen closed before the test began. Try again.");
      const r = await api<{ attemptId: string }>("/api/exams/start", { body: { mode: "mock", mockExamId: mockId, ...(checked ? { consent: { camera: true, pictures: pictures && rules.snapshotSec > 0, browser: navigator.userAgent.slice(0, 200) } } : {}) } });
      going.current = true;
      router.replace(`/exams/${r.attemptId}`);
    } catch (e) { leaveFullscreen(); setErr((e as Error).message); setBusy(false); }
  };

  const row = (ok: boolean | null, text: string) => <li className="flex items-center gap-2 text-sm">{ok === null ? <span className="h-4 w-4 rounded-full border-2 border-[var(--border)]" /> : ok ? <Check size={16} className="text-emerald-500" /> : <X size={16} className="text-rose-500" />} {text}</li>;
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <Link href="/exams" className="muted mb-4 inline-flex items-center gap-1 text-sm hover:underline"><ArrowLeft size={14} /> Exam Simulator</Link>
      <h1 className="h1">{title}</h1>
      <p className="muted mt-1">{total} questions, {minutes} minutes. {RANK[ranked]}</p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="card card-pad">
          <h2 className="h2 mb-3">Instructions</h2>
          <ul className="list-disc space-y-2 pl-5 text-sm">
            <li>The timer starts when you press Start and runs on our server. It does not stop if you close the page.</li>
            <li>Press <strong>Save &amp; Next</strong> to save an answer. Moving away without saving drops a new choice.</li>
            <li>“Answered and marked for review” is marked. “Marked for review” without an answer is not.</li>
            <li>If the internet drops, keep going. Answers wait on this device and are sent when it is back.</li>
            <li>The test submits itself when the time ends.</li>
          </ul>
          <table className="mt-4 w-full text-sm">
            <thead><tr className="muted border-b border-[var(--border)] text-left text-xs"><th className="py-1.5">Type</th><th>Questions</th><th>Right</th><th>Wrong</th></tr></thead>
            <tbody>{(Object.keys(TYPES) as QType[]).filter((t) => counts[t]).map((t) => (
              <tr key={t} className="border-b border-[var(--border)] last:border-0"><td className="py-1.5">{TYPES[t]}</td><td>{counts[t]}</td><td>+{pattern.types?.[t].correct ?? pattern.marks.correct}</td><td>{pattern.types?.[t].wrong ?? (t === "NUMERICAL" ? pattern.marks.incorrectNumerical : pattern.marks.incorrectMcq)}</td></tr>
            ))}</tbody>
          </table>
          {pattern.types?.MULTIPLE.partial && counts.MULTIPLE > 0 && <p className="muted mt-2 text-xs">With more than one correct option, each right option you tick earns +1 if you tick no wrong one.</p>}
        </section>

        <section className="card card-pad">
          <h2 className="h2 mb-3">How do you want to take it?</h2>
          <div className="space-y-2">
            {([["practice", "Practice", "No camera. Works on phones too."], ["checked", "Camera-checked", "Full screen, with your camera on, like a supervised exam."]] as const).map(([k, t, d]) => {
              const off = k === "checked" && proctoring === "OFF";
              return (
                <label key={k} className={cn("flex items-start gap-3 rounded-xl border p-3 text-sm transition", off ? "opacity-50" : "cursor-pointer", mode === k ? "border-electric-500 bg-electric-500/10" : "border-[var(--border)]")}>
                  <input type="radio" name="mode" className="mt-1 accent-electric-500" checked={mode === k} disabled={off} onChange={() => setMode(k)} />
                  <span><strong className="block">{t}</strong><span className="muted">{d}{off && " Not offered for this test."}</span></span>
                </label>
              );
            })}
            {proctoring === "REQUIRED" && <p className="muted text-xs">Only camera-checked attempts count in this ranking. Practice is always open.</p>}
          </div>

          {checked && (
            <div className="mt-4 space-y-4 border-t border-[var(--border)] pt-4">
              <ul className="space-y-1.5">
                {row(fsOk, fsOk ? "This browser can go full screen" : "This browser cannot go full screen. Use Chrome, Edge or Firefox on a computer.")}
                {row(cam === "on" ? true : cam === "failed" ? false : null, cam === "on" ? "Camera is working" : cam === "failed" ? camError : "Camera not checked yet")}
                {rules.faceCheck && cam === "on" && row(faces === null ? null : faces === 1 || faces === "off", faces === null ? "Looking for your face" : faces === "off" ? "Face check is not available on this device. You can still go on." : faces === 1 ? "One face in view" : faces === 0 ? "No face seen. Sit facing the camera with light in front of you." : "More than one face in view")}
              </ul>
              <video ref={video} muted playsInline className={cn("aspect-[4/3] w-full -scale-x-100 rounded-xl bg-black object-cover", cam !== "on" && "hidden")} aria-label="Camera preview" />
              <button className="btn-ghost w-full" onClick={testCamera} disabled={cam === "asking"}>{cam === "asking" ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />} {cam === "on" ? "Check again" : "Check my camera"}</button>
              <div className="rounded-xl bg-[var(--surface-2)] p-3 text-sm">
                <strong>What is watched, and what is kept</strong>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
                  <li>Saved with the time: leaving the tab, another window opening, leaving full screen, reloading, losing the internet or the camera{rules.faceCheck && ", and seeing no face or more than one"}.</li>
                  <li>Not used: your microphone, video recording, and any judgement of your expression or mood.</li>
                  {rules.faceCheck && <li>Faces are counted on your own device. That does not send your picture anywhere.</li>}
                  <li>{rules.snapshotSec ? `Small pictures, about every ${rules.snapshotSec} seconds, only if you agree below. Only administrators can open them, and they are deleted after ${rules.snapshotDays} days.` : "No pictures are saved."}</li>
                  <li>{rules.onLimit === "FLAG" ? `After ${rules.warnLimit} warnings an administrator looks at the attempt. ` : ""}Nothing is decided automatically and your marks do not change.</li>
                </ul>
              </div>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-electric-500" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> I agree to this camera check. If I am under 18, my parent or guardian agrees too.</label>
              {rules.snapshotSec > 0 && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 accent-electric-500" checked={pictures} onChange={(e) => setPictures(e.target.checked)} /> I also agree to small pictures being saved. This is optional.</label>}
            </div>
          )}

          <label className="mt-4 flex items-start gap-2 border-t border-[var(--border)] pt-4 text-sm"><input type="checkbox" className="mt-1 accent-electric-500" checked={ready} onChange={(e) => setReady(e.target.checked)} /> I have read the instructions and I am ready.</label>
          <button className="btn-primary mt-4 w-full" disabled={!can || busy} onClick={start}>{busy ? <Loader2 size={16} className="animate-spin" /> : checked ? <Maximize size={16} /> : <PlayCircle size={16} />} Start the test</button>
          {err && <p className="mt-2 text-sm text-rose-500" role="alert">{err}</p>}
          <p className="muted mt-3 text-xs">A website cannot lock your computer or stop you from using a second device. A supervised room needs a managed exam browser on its own machines.</p>
        </section>
      </div>
    </div>
  );
}
