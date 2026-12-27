import { apiUser, HttpError } from "@/lib/auth";
import { handler } from "@/lib/api";
import { readQuestionImage } from "@/lib/pyqPapers";

/** Serves the picture of one question of a past paper to signed-in users. */
export const GET = handler<{ params: { id: string; n: string } }>(async (_req, { params }) => {
  await apiUser();
  const image = await readQuestionImage(params.id, params.n);
  if (!image) throw new HttpError(404, "Question not found.");
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=604800" } });
});
