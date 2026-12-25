"use client";

/** The camera stays open while the student moves from the check page into the exam, so it lives outside React. */
let stream: MediaStream | null = null;

export const liveStream = () => (stream?.getVideoTracks().some((t) => t.readyState === "live") ? stream : null);

export async function openCamera() {
  const live = liveStream();
  if (live) return live;
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser cannot use a camera on this page.");
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: "user" }, audio: false });
    return stream;
  } catch (e) {
    const name = (e as DOMException).name;
    throw new Error(name === "NotAllowedError" ? "Camera permission was refused. Allow the camera for this site in your browser, then try again." : name === "NotFoundError" ? "No camera was found on this device." : name === "NotReadableError" ? "Another app is using the camera. Close it and try again." : "The camera could not be started.");
  }
}

export function closeCamera() {
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
}

export const canFullscreen = () => typeof document !== "undefined" && !!document.documentElement.requestFullscreen && document.fullscreenEnabled;
/** Some browsers never answer the request, so it counts as refused after a few seconds. */
export const enterFullscreen = () => Promise.race([
  document.documentElement.requestFullscreen({ navigationUI: "hide" }),
  new Promise<void>((done, fail) => setTimeout(() => (document.fullscreenElement ? done() : fail(new Error("No answer to the full-screen request."))), 4000)),
]);
export const leaveFullscreen = () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); };

type FaceApi = typeof import("@vladmandic/face-api");
let faces: Promise<FaceApi | null> | null = null;
/** Finds faces on the student's own device. The model file comes from this site and no picture is sent anywhere for it. */
export function loadFaces() {
  faces ??= import("@vladmandic/face-api").then(async (f) => { await f.nets.tinyFaceDetector.loadFromUri("/face"); return f; }).catch(() => null);
  return faces;
}
export async function countFaces(video: HTMLVideoElement): Promise<number | null> {
  const f = await loadFaces();
  if (!f || video.readyState < 2) return null;
  try { return (await f.detectAllFaces(video, new f.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.45 }))).length; } catch { return null; }
}

export function picture(video: HTMLVideoElement) {
  const c = document.createElement("canvas");
  c.width = 320; c.height = Math.round((320 * video.videoHeight) / Math.max(1, video.videoWidth)) || 240;
  c.getContext("2d")!.drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.5).split(",")[1];
}
