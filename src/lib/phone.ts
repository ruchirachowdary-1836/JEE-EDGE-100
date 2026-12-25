import { z } from "zod";

/** "98765 43210", "09876543210" and "+91-98765-43210" all become "+919876543210". Other countries need the + and code. */
export function normalizePhone(raw: string): string | null {
  const t = raw.trim();
  if (!/^\+?[0-9 ()-]+$/.test(t)) return null;
  const d = t.replace(/[^0-9]/g, "");
  if (t.startsWith("+") && !d.startsWith("91")) return /^[1-9]\d{7,14}$/.test(d) ? `+${d}` : null;
  const local = d.length === 12 && d.startsWith("91") ? d.slice(2) : d.length === 11 && d.startsWith("0") ? d.slice(1) : d;
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}

export const phoneSchema = z.string().max(30).transform((v, ctx) => {
  const p = normalizePhone(v);
  if (!p) { ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid phone number" }); return z.NEVER; }
  return p;
});
