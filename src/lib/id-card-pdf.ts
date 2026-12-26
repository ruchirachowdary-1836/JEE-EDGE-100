/** The student ID card as a two-page PDF, front and back, at the size of a bank card (85.6 × 54 mm). Runs in the browser. */
import { jsPDF } from "jspdf";
import { SIGNATURE } from "./brand-assets";
import { batchYear, CONTACT_EMAIL, FOUNDER, type IdCardData } from "./id-card";
import { clean, nameImage } from "./marksheet-pdf";

type RGB = [number, number, number];
/** Computer Modern, the lettering of maths books and papers, as base64 TTF */
export type CardFonts = { regular: string; bold: string; italic: string };
/** the artwork of each side without its text, as JPEG data URLs */
export type CardArt = { front: string; back: string };
const W = 85.6, H = 54, M = 6;
const INK: RGB = [58, 14, 29], WINE: RGB = [90, 17, 39], GOLD: RGB = [222, 184, 116], CREAM: RGB = [255, 246, 232], SOFT: RGB = [220, 179, 171], MUTED: RGB = [130, 88, 98];

export function buildIdCard(c: IdCardData, fonts: CardFonts, art: CardArt): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: [W, H], orientation: "landscape", compress: true });
  for (const [style, data] of [["normal", fonts.regular], ["bold", fonts.bold], ["italic", fonts.italic]]) { doc.addFileToVFS(`cm-${style}.ttf`, data); doc.addFont(`cm-${style}.ttf`, "cm", style); }
  const font = (style: "normal" | "bold" | "italic", size: number, color: RGB) => { doc.setFont("cm", style); doc.setFontSize(size); doc.setTextColor(...color); };
  /** Up to `rows` lines, made smaller until the text fits. `upward` keeps the last line at y. */
  const write = (raw: string, x: number, y: number, width: number, size: number, style: "normal" | "bold", color: RGB, rows = 1, upward = false) => {
    const s = clean(raw).trim();
    if (s !== raw.trim() || /[^\x20-\x7e]/.test(s)) { const img = nameImage(raw, `rgb(${color})`); if (img) { const h = Math.min(size * 0.5, (width * img.h) / img.w); doc.addImage(img.data, "PNG", x, y - h * 0.72, (h * img.w) / img.h, h); return; } }
    let z = size; font(style, z, color);
    let lines = doc.splitTextToSize(s, width) as string[];
    while (z > 5 && (lines.length > rows || lines.some((l) => doc.getTextWidth(l) > width))) { z -= 0.25; doc.setFontSize(z); lines = doc.splitTextToSize(s, width) as string[]; }
    lines.slice(0, rows).forEach((l, i) => doc.text(l, x, y + (upward ? i - Math.min(rows, lines.length) + 1 : i) * z * 0.4));
  };

  // front
  doc.addImage(art.front, "JPEG", 0, 0, W, H);
  font("bold", 9.5, WINE); doc.text(batchYear(c.rollNo), 66, 33.5, { align: "center" });
  font("bold", 11.5, CREAM); doc.text("JEE EDGE 100", M, 9.6);
  font("italic", 7, SOFT); doc.text("Student identity card", M, 13.4);
  write(c.name, M, 33, 42, 17, "normal", CREAM, 2, true);
  const field = (label: string, value: string, x: number, width: number, size: number, color: RGB, style: "normal" | "bold" = "normal") => { font("italic", 6.2, SOFT); doc.text(label, x, 41.6); write(value, x, 46, width, size, style, color, 2); };
  field("Roll no.", c.rollNo, M, 22, 11.5, GOLD, "bold"); field("Class", c.className, 31, 17, 8.2, CREAM); field("College", c.college, 51, W - M - 51, 8.2, CREAM);

  // back
  doc.addPage([W, H], "landscape"); doc.addImage(art.back, "JPEG", 0, 0, W, H);
  font("italic", 7, MUTED); doc.text("Contact details", W - M, 10.5, { align: "right" });
  font("bold", 10, INK); doc.text(CONTACT_EMAIL, W - M, 15.2, { align: "right" });
  const sw = 34, sh = (sw * SIGNATURE.h) / SIGNATURE.w;
  doc.addImage(SIGNATURE.data, "PNG", W - M - sw, 37.8 - sh, sw, sh, "sign", "FAST");
  font("bold", 9, INK); doc.text(FOUNDER, W - M, 42.4, { align: "right" });
  font("italic", 7.5, MUTED); doc.text("Founder", W - M, 46, { align: "right" });
  return doc;
}

export async function downloadIdCard(c: IdCardData) {
  const load = async (file: string) => { const r = await fetch(`/brand/${file}`); if (!r.ok) throw new Error(`Could not load ${file}`); let s = ""; for (const x of new Uint8Array(await r.arrayBuffer())) s += String.fromCharCode(x); return btoa(s); };
  const [regular, bold, italic, front, back] = await Promise.all(["cm-regular.ttf", "cm-bold.ttf", "cm-italic.ttf", "id-front.jpg", "id-back.jpg"].map(load));
  buildIdCard(c, { regular, bold, italic }, { front: `data:image/jpeg;base64,${front}`, back: `data:image/jpeg;base64,${back}` }).save(`jee-edge-100-id-${c.rollNo}.pdf`);
}
