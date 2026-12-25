export const MAX_FILE_BYTES = 5 * 1024 * 1024;

/** The type comes from the file's first bytes, never from its name or the browser's claim. */
export function sniff(b: Uint8Array): { mime: string; ext: string } | null {
  const at = (sig: number[]) => sig.every((x, i) => b[i] === x);
  if (at([0x25, 0x50, 0x44, 0x46, 0x2d])) return { mime: "application/pdf", ext: "pdf" };
  if (at([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", ext: "png" };
  if (at([0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg" };
  return null;
}

/** Everything about a material except the file's bytes. */
export const MATERIAL = { id: true, title: true, description: true, kind: true, url: true, mime: true, size: true, chapterId: true, topicId: true, publishStatus: true, createdAt: true } as const;
export type MaterialRow = { id: string; title: string; description: string; kind: "FILE" | "LINK"; url: string | null; mime: string | null; size: number | null };
