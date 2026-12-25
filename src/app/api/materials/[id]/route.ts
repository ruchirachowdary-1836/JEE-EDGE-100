import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { handler } from "@/lib/api";

/** Serves an uploaded file to signed-in users. Drafts are for admins only. */
export const GET = handler<{ params: { id: string } }>(async (_req, { params }) => {
  const user = await apiUser();
  const m = await db.studyMaterial.findUnique({ where: { id: params.id } });
  if (!m?.data || (m.publishStatus !== "PUBLISHED" && user.role !== "ADMIN")) throw new HttpError(404, "File not found.");
  return new Response(new Uint8Array(m.data), {
    headers: { "Content-Type": m.mime!, "Content-Disposition": `attachment; filename="${m.fileName}"`, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" },
  });
});
