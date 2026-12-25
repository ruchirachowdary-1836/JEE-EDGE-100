import { z } from "zod";
import { db } from "@/lib/db";
import { apiUser, HttpError } from "@/lib/auth";
import { body, handler } from "@/lib/api";
import { audit } from "@/lib/audit";
import { MAX_FILE_BYTES, sniff } from "@/lib/materials";

const fields = z.object({
  title: z.string().trim().min(3, "Give it a title").max(160), description: z.string().trim().max(1000).default(""),
  chapterId: z.string().min(1, "Choose a chapter"), topicId: z.string().transform((v) => v || null),
  url: z.string().trim().max(1000).refine((u) => !u || /^https:\/\//i.test(u), "Links must start with https://"),
});

export const POST = handler(async (req) => {
  await apiUser("ADMIN");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_FILE_BYTES + 100_000) throw new HttpError(413, "Files can be up to 5 MB.");
  const form = await req.formData().catch(() => { throw new HttpError(400, "Send the form as multipart data."); });
  const text = (k: string) => { const v = form.get(k); return typeof v === "string" ? v : ""; };
  const d = fields.parse({ title: text("title"), description: text("description"), chapterId: text("chapterId"), topicId: text("topicId"), url: text("url") });
  if (!(await db.chapter.count({ where: { id: d.chapterId } }))) throw new HttpError(400, "Unknown chapter.");
  if (d.topicId && !(await db.topic.count({ where: { id: d.topicId, chapterId: d.chapterId } }))) throw new HttpError(400, "That topic is not in this chapter.");
  const { url, ...base } = d, file = form.get("file");
  if (file instanceof File && file.size) {
    if (file.size > MAX_FILE_BYTES) throw new HttpError(413, "Files can be up to 5 MB.");
    const data = Buffer.from(await file.arrayBuffer()), type = sniff(data);
    if (!type) throw new HttpError(400, "Upload a PDF, PNG or JPEG file.");
    const name = file.name.replace(/\.[^.]*$/, "").replace(/[^\w -]+/g, "").trim().slice(0, 80) || "material";
    return { id: (await db.studyMaterial.create({ data: { ...base, kind: "FILE", fileName: `${name}.${type.ext}`, mime: type.mime, size: data.length, data }, select: { id: true } })).id };
  }
  if (!url) throw new HttpError(400, "Choose a file or enter a link.");
  return { id: (await db.studyMaterial.create({ data: { ...base, kind: "LINK", url }, select: { id: true } })).id };
});

export const PATCH = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const { id, publishStatus } = await body(req, z.object({ id: z.string().min(1), publishStatus: z.enum(["DRAFT", "PUBLISHED"]) }));
  const { count } = await db.studyMaterial.updateMany({ where: { id }, data: { publishStatus } });
  if (!count) throw new HttpError(404, "Material not found.");
  await audit(admin, publishStatus === "PUBLISHED" ? "content.publish" : "content.unpublish", `material:${id}`);
  return { ok: true };
});

export const DELETE = handler(async (req) => {
  const admin = await apiUser("ADMIN");
  const { count } = await db.studyMaterial.deleteMany({ where: { id: new URL(req.url).searchParams.get("id") ?? "" } });
  if (!count) throw new HttpError(404, "Material not found.");
  return { ok: true };
});
