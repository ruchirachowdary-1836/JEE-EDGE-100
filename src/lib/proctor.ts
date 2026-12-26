/** Shared by the exam room and the server. */
export const EVENT_LABEL: Record<string, string> = {
  STARTED: "Test started with consent", TAB_HIDDEN: "Left the exam tab", WINDOW_BLUR: "Another window came to the front", FULLSCREEN_EXIT: "Left full screen",
  CAMERA_LOST: "Camera stopped", CAMERA_BACK: "Camera working again", NO_FACE: "No face seen for a while", MULTIPLE_FACES: "More than one face seen", FACE_BACK: "One face seen again",
  RELOADED: "Exam page opened again", OFFLINE: "Internet connection lost", ONLINE: "Internet connection back", FACE_CHECK_OFF: "Face check not available on this device", LIMIT: "Warning limit reached",
};
/** Things a student does. Face and camera events are only notes for the reviewer, because detection makes mistakes. */
export const WARNING_KINDS = ["TAB_HIDDEN", "WINDOW_BLUR", "FULLSCREEN_EXIT"];
export const CLIENT_KINDS = ["TAB_HIDDEN", "WINDOW_BLUR", "FULLSCREEN_EXIT", "CAMERA_LOST", "CAMERA_BACK", "NO_FACE", "MULTIPLE_FACES", "FACE_BACK", "RELOADED", "OFFLINE", "ONLINE", "FACE_CHECK_OFF"] as const;
/** What a test without a camera records. None of these is a warning, and none changes marks or ranking. */
export const PLAIN_KINDS: string[] = ["TAB_HIDDEN", "WINDOW_BLUR", "FULLSCREEN_EXIT", "RELOADED", "OFFLINE", "ONLINE"];
export type ClientKind = (typeof CLIENT_KINDS)[number];
/** One action often sets off two or three browser events. Within this time they are one warning. */
export const SAME_ACTION_MS = 4000;

export function isNewWarning(kind: string, last: Date | null, now = new Date()) {
  return WARNING_KINDS.includes(kind) && (!last || now.getTime() - last.getTime() > SAME_ACTION_MS);
}
