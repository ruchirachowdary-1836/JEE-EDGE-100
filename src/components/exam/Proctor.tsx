"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Maximize, ShieldAlert } from "lucide-react";
import { api } from "@/lib/client";
import { cn } from "@/lib/utils";
import type { ClientKind } from "@/lib/proctor";
import { canFullscreen, closeCamera, countFaces, enterFullscreen, liveStream, openCamera, picture } from "./camera";

type Notice = { warnings: number; limit: number; flags: boolean };

/** Camera, tab and full-screen checks for one agreed attempt. Everything it notices is listed on the page before the test starts. */
export function Proctor({ attemptId, faceCheck, snapshotSec, warnings: initial, reopened }: { attemptId: string; faceCheck: boolean; snapshotSec: number; warnings: number; reopened: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [cam, setCam] = useState<"on" | "off" | "wait">("wait");
  const [camError, setCamError] = useState("");
  const [full, setFull] = useState(true);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [count, setCount] = useState(initial);
  const [faces, setFaces] = useState<number | null>(null);
  const queue = useRef<{ kind: ClientKind; detail: string }[]>([]);
  const sending = useRef(false);

  const flush = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    while (queue.current.length) {
      try {
        const r = await api<Notice & { warning: boolean }>(`/api/exams/${attemptId}/events`, { body: queue.current[0] });
        queue.current.shift();
        setCount(r.warnings);
        if (r.warning) setNotice(r);
      } catch (e) {
        // offline: keep it and send it later; refused by the server: drop it
        if (e instanceof TypeError) break;
        queue.current.shift();
      }
    }
    sending.current = false;
  }, [attemptId]);
  const log = useCallback((kind: ClientKind, detail = "") => { if (queue.current.length < 100) queue.current.push({ kind, detail }); void flush(); }, [flush]);

  const startCamera = useCallback(async () => {
    setCamError("");
    try {
      const s = await openCamera();
      if (video.current) { video.current.srcObject = s; await video.current.play().catch(() => {}); }
      setCam("on");
      return true;
    } catch (e) { setCam("off"); setCamError((e as Error).message); return false; }
  }, []);

  useEffect(() => {
    let was = !!liveStream();
    if (reopened) log("RELOADED");
    void startCamera().then((ok) => { was = ok; if (!ok) log("CAMERA_LOST"); });
    setFull(!!document.fullscreenElement || !canFullscreen());
    const vis = () => { if (document.hidden) log("TAB_HIDDEN"); };
    const blur = () => { if (!document.hidden) log("WINDOW_BLUR"); };
    const fs = () => { const on = !!document.fullscreenElement; setFull(on); if (!on) log("FULLSCREEN_EXIT"); };
    const off = () => log("OFFLINE"), on = () => { log("ONLINE"); };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("blur", blur);
    document.addEventListener("fullscreenchange", fs);
    window.addEventListener("offline", off);
    window.addEventListener("online", on);
    const watch = setInterval(() => {
      const live = !!liveStream() && !liveStream()!.getVideoTracks()[0].muted;
      if (live !== was) { was = live; setCam(live ? "on" : "off"); log(live ? "CAMERA_BACK" : "CAMERA_LOST"); }
      void flush();
    }, 3000);
    return () => {
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("blur", blur);
      document.removeEventListener("fullscreenchange", fs);
      window.removeEventListener("offline", off);
      window.removeEventListener("online", on);
      clearInterval(watch);
      closeCamera();
    };
  }, [log, flush, startCamera, reopened]);

  // face check: a state must hold for three looks (about 12 seconds) before it is noted
  useEffect(() => {
    if (!faceCheck) return;
    let held = 0, last: string | null = null, noted = "ONE", misses = 0, stop = false;
    const look = async () => {
      if (stop) return;
      const n = video.current && liveStream() ? await countFaces(video.current) : null;
      if (stop) return;
      if (n === null) { if (liveStream() && ++misses === 5) { log("FACE_CHECK_OFF"); return; } }
      else {
        misses = 0;
        setFaces(n);
        const now = n === 0 ? "NONE" : n === 1 ? "ONE" : "MANY";
        held = now === last ? held + 1 : 1;
        last = now;
        if (held === 3 && now !== noted) { noted = now; log(now === "NONE" ? "NO_FACE" : now === "MANY" ? "MULTIPLE_FACES" : "FACE_BACK"); }
      }
      setTimeout(look, 4000);
    };
    const first = setTimeout(look, 3000);
    return () => { stop = true; clearTimeout(first); };
  }, [faceCheck, log]);

  useEffect(() => {
    if (!snapshotSec) return;
    const take = () => { if (video.current && liveStream() && video.current.videoWidth) void api(`/api/exams/${attemptId}/snapshot`, { body: { jpeg: picture(video.current) } }).catch(() => {}); };
    const first = setTimeout(take, 5000), id = setInterval(take, snapshotSec * 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [attemptId, snapshotSec]);

  const strong = notice && notice.warnings > 1;
  return (
    <>
      <div className="mb-3 rounded-xl border border-[var(--border)] p-2">
        <video ref={video} muted playsInline className="aspect-[4/3] w-full -scale-x-100 rounded-lg bg-black object-cover" aria-label="Your camera" />
        <div className="mt-2 flex items-center gap-2 text-xs" aria-live="polite">
          <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", cam === "on" ? "bg-rose-500" : "bg-slate-400")} />
          <span className="font-semibold">{cam === "on" ? "Camera is on" : cam === "wait" ? "Starting the camera" : "Camera is off"}</span>
          {cam === "on" && faces !== null && faces !== 1 && <span className="muted">{faces === 0 ? "No face in view" : `${faces} faces in view`}</span>}
          <span className="muted ml-auto">{count} {count === 1 ? "warning" : "warnings"}</span>
        </div>
        <p className="muted mt-1 text-[11px]">{snapshotSec ? "A small picture is saved now and then, as you agreed." : "No pictures or video are saved."}</p>
      </div>
      {cam === "off" && (
        // the camera is compulsory: the questions stay covered until it is back
        <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950 p-4" role="alertdialog" aria-labelledby="camera-title">
          <div className="card card-pad w-full max-w-md text-center">
            <CameraOff size={36} className="mx-auto mb-2 text-rose-500" />
            <h2 id="camera-title" className="h2">Turn your camera on to continue</h2>
            <p className="muted mt-2 text-sm">Your saved answers are safe, but the timer is still running. If the camera cannot be fixed, your saved answers are submitted when the time ends.</p>
            {camError && <p className="mt-2 text-sm text-rose-500" role="alert">{camError}</p>}
            <button className="btn-primary mt-4 w-full" autoFocus onClick={startCamera}><Camera size={16} /> Turn the camera on</button>
          </div>
        </div>
      )}
      {(!full || notice) && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/85 p-4" role="alertdialog" aria-labelledby="proctor-title">
          <div className="card card-pad w-full max-w-md text-center">
            <ShieldAlert size={36} className={cn("mx-auto mb-2", strong ? "text-rose-500" : "text-amber-500")} />
            <h2 id="proctor-title" className="h2">{notice ? (strong ? `Warning ${notice.warnings}: stay on the exam` : "You left the exam screen") : "The exam needs the full screen"}</h2>
            <p className="muted mt-2 text-sm">
              {notice ? <>This was recorded with the time. {notice.flags && (notice.warnings >= notice.limit ? "This attempt is now marked for an administrator to look at. Your marks are not changed, and you can keep going." : `After ${notice.limit} warnings the attempt is marked for an administrator to look at.`)}</> : "Your answers are saved and the timer is still running."}
            </p>
            <button className="btn-primary mt-4 w-full" autoFocus onClick={async () => { if (canFullscreen() && !document.fullscreenElement) { try { await enterFullscreen(); } catch { /* the browser refused; the student can press again */ } } setNotice(null); setFull(!!document.fullscreenElement || !canFullscreen()); }}>
              <Maximize size={16} /> Return to the exam
            </button>
          </div>
        </div>
      )}
    </>
  );
}
