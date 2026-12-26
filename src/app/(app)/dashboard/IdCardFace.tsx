import type { CSSProperties, ReactNode } from "react";
import { batchYear, CARD, CONTACT_EMAIL, FOUNDER, type IdCardData } from "@/lib/id-card";
import { BackArt, FrontArt } from "./IdCardArt";

const INK = "#3a0e1d", GOLD = "#deb874", CREAM = "#fff6e8", SOFT = "#dcb3ab", MUTED = "#825862";
export const FRONT = "linear-gradient(125deg, #6f1733 0%, #4a0d21 48%, #2f0615 100%)", BACK = "linear-gradient(125deg, #fffaf2 0%, #f8ebdd 100%)";
/** millimetres on the card, as a share of its width */
const mm = (n: number) => `${((n / CARD.w) * 100).toFixed(3)}cqw`;
const pt = (n: number) => mm(n * 0.3528);
const serif = "KaTeX_Main, 'Times New Roman', serif";
const T = ({ x, y, right, size, color, italic, bold, width, lines = 1, up, children }: { x?: number; y: number; right?: number; size: number; color: string; italic?: boolean; bold?: boolean; width?: number; lines?: number; up?: boolean; children: ReactNode }) => {
  const s: CSSProperties = { position: "absolute", left: x === undefined ? undefined : mm(x), right: right === undefined ? undefined : mm(right), ...(up ? { bottom: mm(CARD.h - y) } : { top: mm(y) }), width: width ? mm(width) : undefined, fontFamily: serif, fontSize: pt(size), lineHeight: 1.12, color, fontStyle: italic ? "italic" : undefined, fontWeight: bold ? 700 : 400, ...(width ? { display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden", overflowWrap: "anywhere" } : { whiteSpace: "nowrap" }) };
  return <div style={s}>{children}</div>;
};
export const face = (background: string): CSSProperties => ({ position: "absolute", inset: 0, overflow: "hidden", background, borderRadius: mm(3.2) });
const fit = (s: string, steps: [number, number][], small: number) => steps.find(([n]) => s.length <= n)?.[1] ?? small;

export function IdCardFront({ card }: { card: IdCardData }) {
  return (
    <div style={face(FRONT)}>
      <FrontArt />
      <T x={6} y={5.8} size={11.5} color={CREAM} bold>JEE EDGE 100</T>
      <T x={6} y={11} size={7} color={SOFT} italic>Student identity card</T>
      <T x={56} y={30.6} size={9.5} color="#5a1127" bold><span style={{ display: "block", width: mm(20), textAlign: "center" }}>{batchYear(card.rollNo)}</span></T>
      <T x={6} y={34.6} up size={fit(card.name, [[16, 17], [30, 13.5], [44, 11.5]], 9)} color={CREAM} width={43} lines={2}>{card.name}</T>
      <T x={6} y={39.4} size={6.4} color={SOFT} italic>Roll no.</T><T x={6} y={42.2} size={11.5} color={GOLD} bold>{card.rollNo}</T>
      <T x={31} y={39.4} size={6.4} color={SOFT} italic>Class</T><T x={31} y={42.9} size={fit(card.className, [[10, 8.2]], 7)} color={CREAM} width={18.5} lines={3}>{card.className}</T>
      <T x={51} y={39.4} size={6.4} color={SOFT} italic>College</T><T x={51} y={42.9} size={fit(card.college, [[42, 8.2], [64, 6.8]], 5.8)} color={CREAM} width={29} lines={3}>{card.college}</T>
    </div>
  );
}

export function IdCardBack({ signature = "/brand/signature.png" }: { signature?: string }) {
  return (
    <div style={face(BACK)}>
      <BackArt />
      <T right={6} y={7.6} size={7} color={MUTED} italic>Contact details</T><T right={6} y={11.2} size={10} color={INK} bold>{CONTACT_EMAIL}</T>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={signature} alt={`Signature of ${FOUNDER}`} style={{ position: "absolute", right: mm(5.5), top: mm(29), width: mm(34), maxWidth: "none", height: "auto" }} />
      <T right={6} y={39.6} size={9} color={INK} bold>{FOUNDER}</T><T right={6} y={43.6} size={7.5} color={MUTED} italic>Founder</T>
    </div>
  );
}
