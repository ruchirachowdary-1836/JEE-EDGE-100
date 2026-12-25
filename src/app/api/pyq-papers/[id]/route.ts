import { apiUser, HttpError } from "@/lib/auth";
import { handler } from "@/lib/api";
import { readPaper } from "@/lib/pyqPapers";

/** Serves a previous-year paper to signed-in users; ?download=1 saves it instead of opening it. */
export const GET = handler<{ params: { id: string } }>(async (req, { params }) => {
  await apiUser();
  const paper = await readPaper(params.id);
  if (!paper) throw new HttpError(404, "Paper not found.");
  const how = new URL(req.url).searchParams.has("download") ? "attachment" : "inline";
  return new Response(new Uint8Array(paper.data), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `${how}; filename="${paper.name}"`, "Cache-Control": "private, max-age=3600" },
  });
});
