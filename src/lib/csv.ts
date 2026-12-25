import "server-only";

// Quotes every cell and defuses spreadsheet formulas, because names come from the public.
const cell = (v: string | number) => { const s = String(v); return `"${(typeof v === "string" && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`; };

export function csvResponse(rows: (string | number)[][], filename: string) {
  const csv = rows.map((l) => l.map(cell).join(",")).join("\r\n");
  return new Response("\ufeff" + csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${filename}"`, "cache-control": "no-store" } });
}
export const istStamp = (d: Date) => new Date(d.getTime() + 5.5 * 3600_000).toISOString().slice(0, 16).replace("T", " ");
