import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { handler } from "@/lib/api";

export const GET = handler<{ params: { id: string } }>(async (_req, { params }) => {
  await apiUser("ADMIN");
  const s = await db.proctorSnapshot.findUnique({ where: { id: params.id } });
  if (!s || s.expiresAt < new Date()) throw new HttpError(404, "Picture not found.");
  return new Response(new Uint8Array(s.data), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" } });
});
