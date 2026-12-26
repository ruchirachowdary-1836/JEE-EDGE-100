import type { CSSProperties } from "react";

/** Order in which the bubbles on the answer sheet are filled: one choice per row. */
const FILLED = [1, 3, 0, 2, 1];
const at = (i: number) => ({ "--i": i }) as CSSProperties;
const BURST = ["∫", "π", "Σ", "θ", "√", "λ", "Δ", "∞"];

/** A JEE student's year in one drawing: the answer sheet fills in, a projectile flies to 2027, an atom and a benzene ring turn.
 *  Everything is drawn in its finished state, so it still makes sense with motion switched off. */
export function HeroArt() {
  return (
    <div className="mx-auto w-full max-w-xl" aria-hidden>
      <svg viewBox="0 0 520 470" className="jee-art w-full overflow-visible">
        <defs>
          <linearGradient id="jee-wine" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#8f2340" /><stop offset="1" stopColor="#dd7386" /></linearGradient>
          <linearGradient id="jee-area" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#dd7386" stopOpacity="0.45" /><stop offset="1" stopColor="#dd7386" stopOpacity="0" /></linearGradient>
        </defs>

        {/* the new year, with formula fireworks */}
        <g transform="translate(405 82)">
          {BURST.map((s, i) => { const a = ((i + 0.5) / BURST.length) * Math.PI * 2; return <text key={s} className="jee-burst" x={Math.cos(a) * 82} y={Math.sin(a) * 58 + 7} textAnchor="middle" fontSize="21" fontStyle="italic" fontFamily="Cambria, 'Times New Roman', serif" fill={i % 2 ? "#dba04a" : "#dd7386"} style={{ "--x": `${-Math.cos(a) * 82}px`, "--y": `${-Math.sin(a) * 58}px`, animationDelay: `${i * 0.05}s` } as CSSProperties}>{s}</text>; })}
          <text className="jee-year" textAnchor="middle" y="13" fontSize="42" fontWeight="800" fill="url(#jee-wine)" style={{ fontFamily: "var(--font-display)" }}>2027</text>
        </g>

        {/* projectile: the range equation's parabola, from the ground up to the year */}
        <path d="M22 440 Q 170 -110 338 82" fill="none" stroke="#dd7386" strokeWidth="2" strokeDasharray="3 8" strokeLinecap="round" opacity="0.75" />
        <circle r="8" fill="url(#jee-wine)" className="jee-ball" style={{ offsetPath: "path('M22 440 Q 170 -110 338 82')" } as CSSProperties} />

        {/* answer sheet */}
        <g transform="rotate(-4 265 280)">
          <rect x="140" y="150" width="256" height="282" rx="20" fill="var(--surface)" stroke="var(--border)" strokeWidth="1.5" />
          <path d="M140 194V170a20 20 0 0 1 20-20H376a20 20 0 0 1 20 20V194Z" fill="url(#jee-wine)" />
          <text x="162" y="178" fontSize="15" fontWeight="700" fill="#fff">Answer sheet</text>
          <g transform="translate(366 172)" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round"><circle r="11" /><path d="M0 0V-7" className="jee-hand" /><path d="M0 0H5" /></g>
          {FILLED.map((pick, r) => (
            <g key={r} transform={`translate(0 ${222 + r * 42})`}>
              <text x="168" y="5" fontSize="14" fontWeight="600" textAnchor="middle" fill="var(--muted)">{r + 1}</text>
              {["A", "B", "C", "D"].map((l, c) => <g key={l} transform={`translate(${212 + c * 46} 0)`}>
                <circle r="13" fill="none" stroke="var(--muted)" strokeOpacity="0.55" strokeWidth="1.5" />
                <text y="4.5" fontSize="12" textAnchor="middle" fill="var(--muted)">{l}</text>
                {c === pick && <circle r="13" fill="url(#jee-wine)" className="jee-fill" style={at(r)} />}
              </g>)}
            </g>
          ))}
          <g className="jee-pencil"><g transform="translate(258 390) rotate(35)"><path d="M0 0 6 -14H-6Z" fill="#f0d3b0" /><path d="M0 0 2 -5H-2Z" fill="#4a1622" /><rect x="-6" y="-66" width="12" height="52" fill="#dba04a" /><rect x="-6" y="-74" width="12" height="9" rx="2" fill="#dd7386" /></g></g>
        </g>

        {/* atom */}
        <g transform="translate(62 150)">
          {[0, 60, 120].map((r, i) => <g key={r} transform={`rotate(${r})`}><ellipse rx="50" ry="18" fill="none" stroke="#dd7386" strokeOpacity="0.65" strokeWidth="1.5" /><circle r="4" fill="#dba04a" className="jee-electron" style={{ offsetPath: "path('M-50 0A50 18 0 1 1 50 0A50 18 0 1 1 -50 0')", animationDelay: `${-i * 1.3}s` } as CSSProperties} /></g>)}
          <circle r="7" fill="url(#jee-wine)" />
        </g>

        {/* benzene ring */}
        <g transform="translate(462 262)"><g className="jee-spin" fill="none" stroke="#dba04a" strokeWidth="2.5" strokeLinejoin="round"><path d="M0-34 29.4-17V17L0 34-29.4 17V-17Z" /><circle r="19" strokeDasharray="7 5" /></g></g>

        {/* area under a curve */}
        <g transform="translate(410 440)" fill="none" stroke="var(--muted)" strokeWidth="1.5" strokeLinecap="round">
          <path d="M8-8C30-62 58-62 78-34S100-20 104-24V0H8Z" fill="url(#jee-area)" stroke="none" className="jee-area" /><path d="M0-84V0H112" /><path d="M8-8C30-62 58-62 78-34S100-20 104-24" stroke="#b83a55" strokeWidth="2.5" pathLength={1} className="jee-curve" />
        </g>
      </svg>
    </div>
  );
}

/** A travelling wave with a particle riding along it, from today to exam day. */
export function WaveLine() {
  const wave = Array.from({ length: 121 }, (_, i) => `${i ? "L" : "M"}${i * 10} ${(30 - Math.sin((i / 120) * Math.PI * 8) * 14).toFixed(1)}`).join("");
  return (
    <div className="mt-8" aria-hidden>
      <svg viewBox="0 0 1200 60" className="jee-art w-full overflow-visible"><path d={wave} fill="none" stroke="#dd7386" strokeOpacity="0.5" strokeWidth="2.5" /><circle r="8" fill="#b83a55" className="jee-rider" style={{ offsetPath: `path('${wave}')` } as CSSProperties} /></svg>
      <div className="mt-1 flex justify-between text-xs font-bold uppercase tracking-widest text-electric-600 dark:text-electric-300"><span>Today</span><span>Exam day</span></div>
    </div>
  );
}
