import { HttpError } from "./auth";

/** Checks a base64 picture by its first bytes, never by the type the browser claims. */
export function readPicture(b64: string, maxBytes = 3_000_000): { type: "image/jpeg" | "image/png" | "image/webp"; data: string } {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new HttpError(400, "The picture could not be read.");
  const buf = Buffer.from(b64, "base64");
  if (buf.length > maxBytes) throw new HttpError(413, "The picture is too large. Use one under 3 MB.");
  const type = buf[0] === 0xff && buf[1] === 0xd8 ? "image/jpeg" : buf.subarray(0, 4).toString("hex") === "89504e47" ? "image/png" : buf.subarray(0, 4).toString() === "RIFF" && buf.subarray(8, 12).toString() === "WEBP" ? "image/webp" : null;
  if (!type) throw new HttpError(400, "Use a JPG, PNG or WebP picture.");
  return { type, data: b64 };
}
