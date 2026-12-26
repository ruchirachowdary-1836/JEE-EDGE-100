import type { ReactNode } from "react";
import { CARD } from "@/lib/id-card";

const loop = { repeatCount: "indefinite" } as const;
const S = ".45 0 .55 1";
const Svg = ({ children }: { children: ReactNode }) => <svg viewBox={`0 0 ${CARD.w} ${CARD.h}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} aria-hidden>{children}</svg>;

/** Symbols that rise from the flask: how far they drift sideways, their size, and when they start. */
const BUBBLES: [string, number, number, number][] = [["∫", -9, 3.1, 0], ["π", 8, 2.9, 1.6], ["Ω", -3.5, 2.6, 3.2], ["Σ", 10, 3, 4.8], ["λ", 1, 2.5, 6.4]];
const FLASK = "M62.4 15.5V21.6L53.6 33.6Q51.9 36.7 55.4 36.9H76.6Q80.1 36.7 78.4 33.6L69.6 21.6V15.5Z";
const RISING: [number, number, number][] = [[58, 0.55, 0], [61.2, 0.4, 1.1], [71.8, 0.55, 2.1], [74.5, 0.4, 0.6], [73.2, 0.35, 2.9], [59.6, 0.35, 3.4]];
const wave = (d: number) => `M20 ${26.6}q4 ${-d} 8 0${"t8 0".repeat(9)}V40H20Z`;

/** A glass flask of golden liquid. Its bubbles carry the symbols of physics, chemistry and maths. */
export function FrontArt() {
  return (
    <Svg>
      <defs>
        <radialGradient id="id-glow"><stop offset="0" stopColor="#f0b45f" stopOpacity=".4" /><stop offset=".55" stopColor="#c9516a" stopOpacity=".16" /><stop offset="1" stopColor="#c9516a" stopOpacity="0" /></radialGradient>
        <linearGradient id="id-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffdf9a" /><stop offset=".45" stopColor="#eda94a" /><stop offset="1" stopColor="#c9543f" /></linearGradient>
        <linearGradient id="id-glass" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity=".42" /><stop offset=".22" stopColor="#fff" stopOpacity=".1" /><stop offset=".75" stopColor="#fff" stopOpacity=".05" /><stop offset="1" stopColor="#fff" stopOpacity=".3" /></linearGradient>
        <radialGradient id="id-ball" cx=".34" cy=".28" r=".8"><stop offset="0" stopColor="#fffaf0" /><stop offset=".35" stopColor="#ffe0a6" /><stop offset=".8" stopColor="#e2a04c" /><stop offset="1" stopColor="#b8683a" /></radialGradient>
        <clipPath id="id-flask"><path d={FLASK} /></clipPath>
      </defs>
      <circle cx="66" cy="22" r="27" fill="url(#id-glow)" />
      <ellipse cx="66" cy="37.2" rx="14.5" ry="1" fill="#1d030b" fillOpacity=".55" />
      {BUBBLES.map(([symbol, drift, r, start]) => {
        const time = { dur: "8s", begin: `${start - 8}s`, ...loop };
        return (
          <g key={symbol} opacity="0">
            <animateTransform attributeName="transform" type="translate" {...time} calcMode="spline" keyTimes="0;.3;.7;1" keySplines={`${S};${S};${S}`} values={`66 16;${66 + drift * 0.6} 10.5;${66 + drift} 6;${66 + drift * 0.85} -4`} />
            <animate attributeName="opacity" {...time} keyTimes="0;.12;.8;1" values="0;1;1;0" />
            <g><animateTransform attributeName="transform" type="scale" {...time} keyTimes="0;.35;1" values=".25;1;1" />
              <circle r={r} fill="url(#id-ball)" /><ellipse cx={-r * 0.35} cy={-r * 0.55} rx={r * 0.3} ry={r * 0.16} fill="#fff" fillOpacity=".85" transform={`rotate(-28 ${-r * 0.35} ${-r * 0.55})`} />
              <text y={r * 0.42} textAnchor="middle" fontFamily="KaTeX_Main, 'Cambria Math', 'Times New Roman', serif" fontWeight="700" fontSize={r * 1.25} fill="#5a1127">{symbol}</text></g>
          </g>
        );
      })}
      <path d={FLASK} fill="#fff" fillOpacity=".08" />
      <g clipPath="url(#id-flask)">
        <path fill="#ffe7b5" fillOpacity=".55" d={wave(1.4)}><animateTransform attributeName="transform" type="translate" from="0 -.7" to="-16 -.7" dur="4s" {...loop} /></path>
        <path fill="url(#id-gold)" d={wave(-1.3)}><animateTransform attributeName="transform" type="translate" from="-16 0" to="0 0" dur="4s" {...loop} /></path>
        {RISING.map(([x, r, t]) => <circle key={x} cx={x} cy="36" r={r} fill="#fff" fillOpacity="0"><animate attributeName="cy" values="36.5;27" dur="4s" begin={`${t - 4}s`} {...loop} /><animate attributeName="fill-opacity" values="0;.75;.75;0" keyTimes="0;.2;.85;1" dur="4s" begin={`${t - 4}s`} {...loop} /></circle>)}
      </g>
      <path d={FLASK} fill="url(#id-glass)" />
      <path d="M63.6 17V22L56 32.6Q55.4 33.8 56.4 33.7L64.9 22.3V17Z" fill="#fff" fillOpacity=".32" />
      <rect x="61" y="14.2" width="10" height="1.9" rx=".95" fill="#fff3dc" fillOpacity=".92" />
      {[[51.5, 7, 0], [81.5, 15, 1.3], [54.5, 21, 2.2], [80, 27, 0.7]].map(([x, y, t]) => <path key={x} transform={`translate(${x} ${y})`} d="M0 -1Q.14 -.14 1 0Q.14 .14 0 1Q-.14 .14 -1 0Q-.14 -.14 0 -1Z" fill="#ffe3ad"><animate attributeName="fill-opacity" values="1;.15;1" dur="4s" begin={`${-t}s`} {...loop} /></path>)}
    </Svg>
  );
}

/** Newton's cradle: the end balls swing in turn. */
export function BackArt() {
  const ball = (i: number) => {
    const x = 13.4 + i * 5.3, end = i === 0 || i === 4, at = (deg: number) => `${deg} ${x} 17.3`;
    return (
      <g key={i}>
        {i === 0 && <animateTransform attributeName="transform" type="rotate" dur="2s" {...loop} calcMode="spline" keyTimes="0;.25;.5;1" keySplines=".2 .6 .4 1;.6 0 .8 .4;0 0 1 1" values={[0, 26, 0, 0].map(at).join(";")} />}
        {i === 4 && <animateTransform attributeName="transform" type="rotate" dur="2s" {...loop} calcMode="spline" keyTimes="0;.5;.75;1" keySplines="0 0 1 1;.2 .6 .4 1;.6 0 .8 .4" values={[0, 0, -26, 0].map(at).join(";")} />}
        <path d={`M${x} 17.3V32`} stroke="#c9a08c" strokeWidth=".22" /><circle cx={x} cy="34" r="2.63" fill={`url(#${end ? "id-brass" : "id-ruby"})`} />
        <ellipse cx={x - 0.9} cy="32.7" rx=".75" ry=".42" fill="#fff" fillOpacity=".75" transform={`rotate(-28 ${x - 0.9} 32.7)`} />
      </g>
    );
  };
  return (
    <Svg>
      <defs>
        <radialGradient id="id-brass" cx=".34" cy=".28" r=".85"><stop offset="0" stopColor="#fff6dd" /><stop offset=".35" stopColor="#f3ca7d" /><stop offset=".8" stopColor="#c98a3a" /><stop offset="1" stopColor="#8f5524" /></radialGradient>
        <radialGradient id="id-ruby" cx=".34" cy=".28" r=".85"><stop offset="0" stopColor="#f4b9c2" /><stop offset=".35" stopColor="#b93b58" /><stop offset=".8" stopColor="#74152f" /><stop offset="1" stopColor="#430819" /></radialGradient>
        <linearGradient id="id-bar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fbe3ae" /><stop offset=".5" stopColor="#d9a354" /><stop offset="1" stopColor="#a86c2c" /></linearGradient>
        <linearGradient id="id-post" x1="0" x2="1"><stop offset="0" stopColor="#fbe3ae" /><stop offset="1" stopColor="#b57a35" /></linearGradient>
        <linearGradient id="id-base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8f2340" /><stop offset="1" stopColor="#4a0d21" /></linearGradient>
        <radialGradient id="id-warm"><stop offset="0" stopColor="#f3c98c" stopOpacity=".5" /><stop offset="1" stopColor="#f3c98c" stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="24" cy="30" r="23" fill="url(#id-warm)" />
      <g transform="translate(2 4.7) scale(.9)">
      <ellipse cx="24" cy="46" rx="18" ry="1.1" fill="#7d4a3a" fillOpacity=".22" />
      <rect x="8.2" y="16.4" width="1.3" height="26" rx=".6" fill="url(#id-post)" /><rect x="38.5" y="16.4" width="1.3" height="26" rx=".6" fill="url(#id-post)" />
      <rect x="7.6" y="16" width="32.8" height="1.6" rx=".8" fill="url(#id-bar)" />
      <rect x="7" y="42" width="34" height="3.7" rx="1.3" fill="url(#id-base)" />
      {[1, 2, 3, 0, 4].map(ball)}
      </g>
    </Svg>
  );
}
