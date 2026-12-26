import { z } from "zod";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { apiUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { body, handler } from "@/lib/api";
import { readPicture } from "@/lib/picture";

/** Stores a picture for a question. The type comes from the file's own bytes; anything but JPG, PNG or WebP is refused. */
export const POST = handler(async (req) => {
  const admin = await apiUser("ADMIN"), { image } = await body(req, z.object({ image: z.string().max(2_800_000, "Use a picture under 2 MB.") }));
  const p = readPicture(image, 2_000_000), data = Buffer.from(p.data, "base64"), hash = createHash("sha256").update(data).digest("hex");
  const m = await db.media.upsert({ where: { hash }, create: { mime: p.type, size: data.length, hash, data }, update: {}, select: { id: true } });
  await audit(admin, "media.add", `media:${m.id}`, `${data.length} bytes`);
  return { id: m.id, text: `![diagram](/api/media/${m.id})` };
});
