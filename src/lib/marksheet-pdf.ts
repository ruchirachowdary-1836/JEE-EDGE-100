/** Builds the JEE EDGE 100 marksheet: statement of marks, analysis and preparation plan. Runs in the browser. */
import { jsPDF } from "jspdf";
import { SIGNATURE, STAMP } from "./brand-assets";
import { isSample, SAMPLE_NOTE } from "./sample";
import { estimate, ESTIMATE_BASIS, ESTIMATE_NOTE } from "./percentile";
import { advice, analyse, chapterAction, mins, weekPlan, SUBJECT_NAME, type ReportInput } from "./report";

type RGB = [number, number, number];
const INK: RGB = [24, 32, 74], RUST: RGB = [140, 47, 27], GREY: RGB = [95, 99, 115], LINE: RGB = [208, 202, 188], CREAM: RGB = [250, 246, 236];
const GREEN: RGB = [22, 120, 82], RED: RGB = [176, 42, 48], AMBER: RGB = [196, 137, 34];
const SUBJ: Record<string, RGB> = { physics: [32, 112, 168], chemistry: [30, 128, 92], mathematics: [168, 58, 116], aptitude: [138, 102, 32] };
const W = 210, H = 297, M = 16, CW = W - 2 * M, BOTTOM = H - 22;
/** The app's address. The public edition is told it when it is built; the app itself is wherever the student is. */
const SITE = typeof window === "undefined" ? "" : process.env.NEXT_PUBLIC_RESULTS_API?.replace(/\/+$/, "") || window.location.origin;

/** The built-in PDF fonts cover Latin text only. */
export const clean = (s: string) => s.replace(/[−‐‑]/g, "-").replace(/₹/g, "Rs. ").replace(/[→⇒]/g, "to").replace(/[^\x20-\x7e\xa0-\xff–—‘’“”•…]/g, "");

export function buildMarksheet(r: ReportInput): jsPDF {
  const a = analyse(r), est = estimate(r);
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  let y = 0;
  const date = new Date(r.takenAt).toLocaleString("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });
  const serial = `JE100-${r.id.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(-14)}`;

  const font = (f: "times" | "helvetica", st: "normal" | "bold" | "italic", size: number, c: RGB = INK) => { doc.setFont(f, st); doc.setFontSize(size); doc.setTextColor(...c); };
  const text = (s: string, x: number, yy: number, o?: { align?: "left" | "center" | "right"; maxWidth?: number }) => doc.text(clean(s), x, yy, o);
  const fit = (s: string, w: number) => { let t = clean(s); if (doc.getTextWidth(t) <= w) return t; while (t.length > 1 && doc.getTextWidth(t + "…") > w) t = t.slice(0, -1); return t + "…"; };
  const rule = (yy: number, c: RGB = LINE, w = 0.25) => { doc.setDrawColor(...c); doc.setLineWidth(w); doc.line(M, yy, W - M, yy); };
  const fill = (x: number, yy: number, w: number, h: number, c: RGB) => { doc.setFillColor(...c); doc.rect(x, yy, w, h, "F"); };

  const frame = () => {
    doc.setDrawColor(...INK); doc.setLineWidth(0.7); doc.rect(8, 8, W - 16, H - 16);
    doc.setDrawColor(...RUST); doc.setLineWidth(0.25); doc.rect(9.6, 9.6, W - 19.2, H - 19.2);
  };
  const newPage = (title: string) => {
    doc.addPage(); frame();
    font("times", "bold", 11); text("JEE EDGE 100", M, 18);
    font("helvetica", "normal", 8, GREY); text(fit(`${r.candidate.name || "Student"}  |  ${r.title}`, 120), W - M, 18, { align: "right" });
    rule(21, RUST, 0.4);
    font("times", "bold", 17); text(title, M, 31); y = 38;
  };
  const section = (title: string, need = 24) => { if (y + need > BOTTOM) newPage("Continued"); font("times", "bold", 12.5, RUST); text(title, M, y); y += 2; rule(y); y += 5.5; };
  const para = (s: string, x = M, w = CW, size = 9.2, c: RGB = INK) => {
    font("helvetica", "normal", size, c);
    const lines = doc.splitTextToSize(clean(s), w - 3) as string[];
    if (y + lines.length * 4.4 > BOTTOM) newPage("Continued");
    font("helvetica", "normal", size, c);
    doc.text(lines, x, y); y += lines.length * 4.4;
  };
  /** Table with a repeated header when it runs to the next page. */
  const table = (cols: { h: string; w: number; right?: boolean }[], rows: { cells: string[]; colors?: (RGB | undefined)[]; bold?: boolean }[], rowH = 6.4) => {
    const head = () => { fill(M, y - 4.4, CW, 6.6, INK); let x = M; font("helvetica", "bold", 8, [255, 255, 255]); for (const c of cols) { text(c.h, c.right ? x + c.w - 2 : x + 2, y, { align: c.right ? "right" : "left" }); x += c.w; } y += rowH; };
    head();
    rows.forEach((row, i) => {
      if (y + 2 > BOTTOM) { newPage("Continued"); y += 4; head(); }
      if (row.bold) fill(M, y - 4.4, CW, rowH, [236, 228, 208]); else if (i % 2) fill(M, y - 4.4, CW, rowH, CREAM);
      let x = M;
      cols.forEach((c, k) => { font("helvetica", row.bold ? "bold" : "normal", 8.6, row.colors?.[k] ?? INK); text(fit(row.cells[k], c.w - 3), c.right ? x + c.w - 2 : x + 2, y, { align: c.right ? "right" : "left" }); x += c.w; });
      y += rowH;
    });
    rule(y - 4.2); y += 3;
  };

  // ───────── Page 1: statement of marks ─────────
  frame();
  font("times", "bold", 28); text("JEE EDGE 100", W / 2, 25, { align: "center" });
  font("times", "italic", 10.5, GREY); text("Clear every concept. Train for AIR 100.", W / 2, 31, { align: "center" });
  rule(35, RUST, 0.5); rule(36, RUST, 0.15);
  font("times", "bold", 15, RUST); text("STATEMENT OF MARKS", W / 2, 44, { align: "center" });
  font("helvetica", "normal", 8.4, GREY); text("Practice examination marksheet", W / 2, 48.6, { align: "center" });

  const c = r.candidate;
  const details: [string, string][] = [
    ["Candidate", c.name || "Student"], ["Examination", r.title],
    ["Class", c.className || "—"], ["Taken on", `${date} IST`],
    ["School / coaching", c.school || "—"], ["Duration", `${mins(r.durationSec)} (used ${mins(r.usedSec)})`],
    ["City / state", [c.city, c.state].filter(Boolean).join(", ") || "—"], ["Marksheet no.", serial],
  ];
  fill(M, 53, CW, 36, CREAM); doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.rect(M, 53, CW, 36);
  details.forEach(([k, v], i) => {
    const x = M + 4 + (i % 2) * (CW / 2), yy = 59 + Math.floor(i / 2) * 8;
    font("helvetica", "normal", 7.4, GREY); text(k.toUpperCase(), x, yy - 0.6);
    font("helvetica", "bold", 9.4);
    for (let z = 9.4; z > 6.8 && doc.getTextWidth(clean(v)) > CW / 2 - 8; z -= 0.2) doc.setFontSize(z);
    const img = k === "Candidate" && clean(v).trim() !== v.trim() ? nameImage(v) : null;
    if (img) doc.addImage(img.data, "PNG", x, yy + 0.2, Math.min(80, (4.4 * img.w) / img.h), 4.4); else text(fit(v, CW / 2 - 8), x, yy + 3.6);
  });

  y = 98;
  const cols = [{ h: "Subject", w: 38 }, { h: "Max", w: 20, right: true }, { h: "Marks", w: 22, right: true }, { h: "Correct", w: 21, right: true }, { h: "Wrong", w: 20, right: true }, { h: "Blank", w: 19, right: true }, { h: "Accuracy", w: 20, right: true }, { h: "Time", w: 18, right: true }];
  table(cols, [
    ...a.subjects.map((s) => ({ cells: [s.name, `${s.max}`, `${s.score}`, `${s.correct}`, `${s.incorrect}`, `${s.unattempted}`, s.correct + s.incorrect ? `${s.accuracy}%` : "—", a.timed ? mins(s.sec).split(" ")[0] : "—"], colors: [SUBJ[s.slug], undefined, undefined, GREEN, RED] as (RGB | undefined)[] })),
    { bold: true, cells: ["TOTAL", `${r.max}`, `${r.score}`, `${r.correct}`, `${r.incorrect}`, `${r.unattempted}`, a.attempted ? `${a.accuracy}%` : "—", a.timed ? mins(r.items.reduce((t, i) => t + (i.sec ?? 0), 0)).split(" ")[0] : "—"] },
  ], 8);
  font("helvetica", "normal", 7.6, GREY); text("Marking scheme: +4 correct, -1 wrong, 0 not attempted (same for MCQ and numerical questions).", M, y); y += 7;

  // result panel
  doc.setDrawColor(...RUST); doc.setLineWidth(0.5); doc.rect(M, y, CW, 27);
  const cell = CW / 4;
  ([["MARKS OBTAINED", `${r.score} / ${r.max}`], ["PERCENTAGE", `${r.max ? ((Math.max(0, r.score) / r.max) * 100).toFixed(1) : "0.0"}%`], ["ATTEMPTED", `${a.attempted} of ${r.max / 4}`], ["PERFORMANCE", a.band.label]] as const).forEach(([k, v], i) => {
    if (i) { doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(M + i * cell, y + 4, M + i * cell, y + 16); }
    font("helvetica", "normal", 7, GREY); text(k, M + i * cell + cell / 2, y + 6.5, { align: "center" });
    font("times", "bold", i === 3 ? 13 : 16, i === 0 || i === 3 ? RUST : INK); text(v, M + i * cell + cell / 2, y + 14, { align: "center" });
  });
  font("times", "italic", 10, INK); text(a.band.note, W / 2, y + 22.5, { align: "center" });
  y += 34;

  // subject bars
  font("times", "bold", 12.5, RUST); text("Marks by subject", M, y); y += 6;
  for (const s of a.subjects) {
    font("helvetica", "bold", 8.8, SUBJ[s.slug]); text(s.name, M, y + 3.4);
    fill(M + 30, y, CW - 56, 4.6, [235, 231, 221]); fill(M + 30, y, ((CW - 56) * Math.max(0, s.score)) / s.max, 4.6, SUBJ[s.slug]);
    font("helvetica", "bold", 8.8); text(`${s.score} / ${s.max}`, W - M, y + 3.5, { align: "right" }); y += est ? 7 : 8;
  }
  y += est ? 1 : 3;
  if (est) {
    fill(M, y - 1, CW, 19, CREAM); doc.setDrawColor(...INK); doc.setLineWidth(0.4); doc.rect(M, y - 1, CW, 19);
    ([["ESTIMATED PERCENTILE (2026 SCALE)", est.percentile], ["ESTIMATED ALL INDIA RANK", est.rank]] as const).forEach(([k, v], i) => { const x = M + CW / 4 + (i * CW) / 2; font("helvetica", "normal", 7, GREY); text(k, x, y + 4, { align: "center" }); font("times", "bold", 17, RUST); text(v, x, y + 11, { align: "center" }); });
    font("helvetica", "normal", 7, GREY); text("Not an NTA score. See the percentile and rank card on the next page.", W / 2, y + 15.8, { align: "center" });
  } else for (const t of advice(r, a).slice(0, 2)) { fill(M, y - 2.2, 1.5, 1.5, RUST); para(t, M + 4, CW - 4, 8.8); y += 1.4; }

  // signature + stamp
  const sy = 237;
  doc.addImage(STAMP.data, "PNG", W / 2 - 21, sy - 5, 42, 42, "stamp", "FAST");
  const sw = 50, sh = (sw * SIGNATURE.h) / SIGNATURE.w;
  doc.addImage(SIGNATURE.data, "PNG", W - M - sw - 1, sy + 23 - sh, sw, sh, "sign", "FAST");
  doc.setDrawColor(...INK); doc.setLineWidth(0.3); doc.line(W - M - 52, sy + 24.5, W - M, sy + 24.5); doc.line(M, sy + 24.5, M + 48, sy + 24.5);
  font("times", "bold", 11); text("Ruchira Chowdary", W - M - 26, sy + 29.5, { align: "center" }); text(new Date(r.takenAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }), M + 24, sy + 22.5, { align: "center" });
  font("helvetica", "normal", 8, GREY); text("Founder, JEE EDGE 100", W - M - 26, sy + 33.8, { align: "center" }); text("Date of examination", M + 24, sy + 29.5, { align: "center" });

  // ───────── Percentile and rank card ─────────
  if (est) {
    newPage("Percentile and rank card");
    font("helvetica", "normal", 9, GREY); text("If you had scored these marks in JEE Main 2026", M, y); y += 6;
    doc.setDrawColor(...RUST); doc.setLineWidth(0.5); doc.rect(M, y, CW, 31);
    ([["TOTAL MARKS", `${r.score} / 300`, ""], ["ESTIMATED PERCENTILE", est.percentile, est.percentileRange], ["ESTIMATED ALL INDIA RANK", est.rank, est.rankRange]] as const).forEach(([k, v, n], i) => {
      const w3 = CW / 3, x = M + i * w3 + w3 / 2;
      if (i) { doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(M + i * w3, y + 4, M + i * w3, y + 27); }
      font("helvetica", "normal", 7.2, GREY); text(k, x, y + 8, { align: "center" }); font("times", "bold", 17, i ? RUST : INK); text(v, x, y + 17, { align: "center" }); if (n) { font("helvetica", "normal", 7.6, GREY); text(n, x, y + 24.5, { align: "center" }); }
    });
    y += 41;
    section("JEE Advanced qualifying cutoff, 2026");
    table([{ h: "Category", w: 40 }, { h: "Cutoff percentile (NTA)", w: 48, right: true }, { h: "Marks needed (about)", w: 44, right: true }, { h: "This paper", w: 46, right: true }],
      est.cutoffs.map((k) => ({ cells: [k.category, k.percentile, `${k.marks}`, k.cleared ? "Above cutoff" : `${k.short} marks short`], colors: [undefined, undefined, undefined, k.cleared ? GREEN : RED] })), 7);
    y += 4; section("Your next targets");
    table([{ h: "Percentile", w: 40 }, { h: "Rank (about)", w: 48, right: true }, { h: "Marks needed (about)", w: 44, right: true }, { h: "Marks to add", w: 46, right: true }],
      est.targets.map((k) => ({ cells: [k.percentile, k.rank, `${k.marks}`, k.more ? `+${k.more}` : "Reached"], colors: [undefined, undefined, undefined, k.more ? undefined : GREEN] })), 7);
    y += 4; section("How to read this card"); para(ESTIMATE_NOTE); y += 2.5; para(ESTIMATE_BASIS, M, CW, 8.4, GREY);
  }

  // ───────── Analysis ─────────
  newPage("Detailed analysis");
  section("How the marks were made");
  const row = (n: string, s: typeof a.sectionA) => ({ cells: [n, `${s.total}`, `${s.correct}`, `${s.incorrect}`, `${s.skipped}`, `${s.marks}`, s.correct + s.incorrect ? `${s.accuracy}%` : "—"], colors: [undefined, undefined, GREEN, RED] as (RGB | undefined)[] });
  table([{ h: "Part of paper", w: 58 }, { h: "Questions", w: 22, right: true }, { h: "Correct", w: 20, right: true }, { h: "Wrong", w: 18, right: true }, { h: "Blank", w: 18, right: true }, { h: "Marks", w: 20, right: true }, { h: "Accuracy", w: 22, right: true }],
    [row("Section A: single correct", a.sectionA), row("Section B: numerical", a.sectionB), row("Easy questions", a.easy), row("Medium questions", a.medium), row("Hard questions", a.hard)].filter((x) => x.cells[1] !== "0"));
  if (a.timed) {
    section("Time management");
    const t: [string, string][] = [["Average on correct", r.correct ? mins(a.avgCorrect) : "—"], ["Average on wrong", r.incorrect ? mins(a.avgWrong) : "—"], ["Spent on wrong answers", r.incorrect ? mins(a.wastedSec) : "—"], ["JEE Main average", "2m 24s"]];
    t.forEach(([k, v], i) => { const x = M + (i * CW) / 4; font("times", "bold", 14); text(v, x, y + 2); font("helvetica", "normal", 7.6, GREY); text(k, x, y + 6.5); }); y += 12;
    const total = a.subjects.reduce((s, v) => s + v.sec, 0);
    if (total) {
      let x = M; for (const s of a.subjects) { const w = (CW * s.sec) / total; fill(x, y, w, 5, SUBJ[s.slug]); if (w > 28) { font("helvetica", "bold", 7.4, [255, 255, 255]); text(`${s.name} ${Math.round((s.sec / total) * 100)}%`, x + 2, y + 3.5); } x += w; }
      y += 13;
    }
  }
  section("What this paper says");
  for (const t of advice(r, a)) { fill(M, y - 2.2, 1.5, 1.5, RUST); para(t, M + 4, CW - 4); y += 1.8; }
  y += 4;
  section("Chapter-wise performance", 34);
  table([{ h: "Subject", w: 22 }, { h: "Chapter", w: 62 }, { h: "Qs", w: 11, right: true }, { h: "Right", w: 13, right: true }, { h: "Wrong", w: 14, right: true }, { h: "Blank", w: 13, right: true }, { h: "Marks", w: 14, right: true }, { h: "Reading", w: 29 }],
    a.table.map((v) => ({ cells: [SUBJECT_NAME[v.subject], v.chapter, `${v.total}`, `${v.correct}`, `${v.incorrect}`, `${v.skipped}`, `${v.marks}`, v.diagnosis.split(":")[0].replace("Wrong method or slip", "Method or slip")], colors: [SUBJ[v.subject], undefined, undefined, GREEN, RED, undefined, undefined, v.lost === 0 ? GREEN : v.incorrect ? RED : AMBER] })), 5.8);

  // ───────── Preparation plan ─────────
  newPage("How to prepare next");
  if (a.priority.length) {
    section("Priority chapters, in order");
    a.priority.slice(0, 8).forEach((v, i) => {
      if (y + 18 > BOTTOM) newPage("Continued");
      fill(M, y - 4, 7, 7, SUBJ[v.subject]); font("helvetica", "bold", 9, [255, 255, 255]); text(`${i + 1}`, M + 3.5, y + 0.8, { align: "center" });
      font("helvetica", "bold", 10); text(fit(v.chapter, 95), M + 10, y);
      font("helvetica", "normal", 8, GREY); text(`${SUBJECT_NAME[v.subject]}  |  ${v.lost} marks to recover`, W - M, y, { align: "right" }); y += 4.8;
      para(chapterAction(v), M + 10, CW - 10, 8.8); y += 3.4;
    });
  }
  if (a.strong.length) { y += 1; section("Keep these secure"); para(`${a.strong.slice(0, 10).map((s) => s.chapter).join(", ")}. One quick revision a week is enough.`); y += 5; }
  section("Seven-day plan to the next mock", 80);
  for (const [d, what, how] of weekPlan(a)) {
    if (y + 12 > BOTTOM) newPage("Continued");
    font("times", "bold", 10.5, RUST); text(d, M, y); font("helvetica", "bold", 9.2); text(fit(what, CW - 20), M + 18, y); y += 4.4;
    para(how, M + 18, CW - 18, 8.8, GREY); y += 2.4;
  }
  y += 3;
  section("Exam-day routine", 34);
  for (const t of ["Minutes 0-60: one fast round through all three subjects, answering only direct questions.", "Minutes 60-140: return to marked questions, highest-weight chapters first.", "Minutes 140-170: numericals and the remaining doubtful MCQs. Leave blind guesses blank.", "Minutes 170-180: check that every answer is saved. Stop starting new questions."]) { fill(M, y - 2.2, 1.5, 1.5, RUST); para(t, M + 4, CW - 4); y += 1.2; }

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    font("helvetica", "normal", 6.9, GREY);
    text(`Practice marksheet issued by JEE EDGE 100. Not an NTA, JEE (Main) or JEE (Advanced) document. ${est ? "Percentile and rank are estimates." : "Not a rank or percentile prediction."}`, W / 2, H - 15.5, { align: "center" });
    if (isSample(r.id)) { font("helvetica", "bold", 7.6, RUST); text(SAMPLE_NOTE, W / 2, H - 19, { align: "center" }); font("helvetica", "normal", 6.9); }
    doc.setTextColor(...RUST); doc.textWithLink(SITE.replace(/^https?:\/\//, ""), M, H - 11.8, { url: SITE });
    font("helvetica", "normal", 6.9, GREY); text(`${serial}  |  Page ${p} of ${pages}`, W - M, H - 11.8, { align: "right" });
  }
  doc.setProperties({ title: `Marksheet - ${clean(r.title)}`, author: "JEE EDGE 100", subject: "Practice examination marksheet" });
  return doc;
}

/** Names in Indian scripts are drawn by the browser, because the PDF fonts are Latin only. */
export function nameImage(s: string, color = "#18204a") {
  if (typeof document === "undefined") return null;
  const cv = document.createElement("canvas"), g = cv.getContext("2d");
  if (!g) return null;
  const f = "600 64px system-ui, sans-serif"; g.font = f;
  cv.width = Math.ceil(g.measureText(s).width) + 8; cv.height = 92; g.font = f; g.fillStyle = color; g.textBaseline = "middle"; g.fillText(s, 4, 46);
  return { data: cv.toDataURL("image/png"), w: cv.width, h: cv.height };
}

export function downloadMarksheet(r: ReportInput) {
  const safe = (s: string) => s.normalize("NFKD").replace(/[^a-z0-9]+/gi, "-").replace(/(^-|-$)/g, "").slice(0, 50);
  buildMarksheet(r).save(`JEE-EDGE-100-${safe(r.candidate.name) || "student"}-${safe(r.title)}.pdf`);
}
