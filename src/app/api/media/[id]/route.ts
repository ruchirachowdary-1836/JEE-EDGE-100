import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { handler } from "@/lib/api";

export const GET = handler<{ params: { id: string } }>(async (_req, { params }) => {
  await apiUser();
  const m = await db.media.findUnique({ where: { id: params.id } });
  if (!m) throw new HttpError(404, "Picture not found.");
  // a picture never changes under its id
  return new Response(new Uint8Array(m.data), { headers: { "Content-Type": m.mime, "Content-Length": String(m.size), "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" } });
});
