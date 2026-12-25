// Builds the vintage JEE EDGE 100 stamp (SVG). Usage: node scripts/brand/make-stamp.mjs > scripts/brand/stamp.svg
// The PNG used in the PDF marksheet is a 1000×1000 transparent screenshot of this SVG in a Chromium browser.
const INK = "#8c2f1b";
const C = 500, P = Math.PI;
const pt = (r, a) => `${(C + r * Math.cos(a)).toFixed(1)},${(C + r * Math.sin(a)).toFixed(1)}`;
// scalloped postage edge
const N = 60; let scallop = `M${pt(470, 0)}`;
for (let i = 1; i <= N; i++) scallop += ` A25 25 0 0 1 ${pt(470, (2 * P * i) / N)}`;
// laurel branch leaves, mirrored left/right
const leaves = [];
for (const s of [-1, 1]) for (let i = 0; i < 9; i++) {
  const a = P / 2 + s * (0.3 + i * 0.2), r = 262, x = C + r * Math.cos(a), y = C + r * Math.sin(a);
  const t = (a * 180) / P + (s > 0 ? 90 : -90);
  for (const d of [-32, 32]) leaves.push(`<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(t + d).toFixed(1)})" d="M0 0 Q18 -13 40 0 Q18 13 0 0Z"/>`);
}
const branch = (s) => `<path d="M${pt(262, P / 2 + s * 0.12)} A262 262 0 0 ${s > 0 ? 1 : 0} ${pt(262, P / 2 + s * 2.05)}" fill="none" stroke-width="5"/>`;
const star = (x, y, r) => `<path d="M${Array.from({ length: 10 }, (_, i) => { const q = i % 2 ? r * 0.42 : r, a = -P / 2 + (i * P) / 5; return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join("L")}Z"/>`;
const ticks = Array.from({ length: 120 }, (_, i) => { const a = (2 * P * i) / 120; return `M${pt(312, a)}L${pt(i % 5 ? 320 : 328, a)}`; }).join("");
console.log(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="1000" height="1000" role="img" aria-label="JEE EDGE 100 founder's seal">
<defs>
<path id="top" d="M${C - 364} ${C} A364 364 0 0 1 ${C + 364} ${C}"/>
<path id="bot" d="M${C - 408} ${C} A408 408 0 0 0 ${C + 408} ${C}"/>
<filter id="worn" x="0" y="0" width="100%" height="100%">
<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" result="wob"/>
<feDisplacementMap in="SourceGraphic" in2="wob" scale="5" result="ink"/>
<feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="3" seed="21"/>
<feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -7 0 0 0 5.0" result="speck"/>
<feComposite in="ink" in2="speck" operator="in"/>
</filter>
</defs>
<g filter="url(#worn)" fill="${INK}" stroke="${INK}" stroke-width="0" font-family="Georgia, 'Times New Roman', serif" text-anchor="middle">
<path d="${scallop}Z" fill="none" stroke-width="9"/>
<circle cx="500" cy="500" r="438" fill="none" stroke-width="5"/>
<circle cx="500" cy="500" r="332" fill="none" stroke-width="8"/>
<circle cx="500" cy="500" r="308" fill="none" stroke-width="3"/>
<path d="${ticks}" stroke-width="3"/>
<text font-size="82" font-weight="700" letter-spacing="15"><textPath href="#top" startOffset="50%">JEE EDGE 100</textPath></text>
<text font-size="46" font-weight="700" letter-spacing="9"><textPath href="#bot" startOffset="50%">CLEAR EVERY CONCEPT</textPath></text>
${star(118, 520, 24)}${star(882, 520, 24)}
<g>${leaves.join("")}</g>${branch(1)}${branch(-1)}
${star(500, 290, 22)}${star(448, 304, 13)}${star(552, 304, 13)}
<text x="500" y="386" font-size="44" font-weight="700" letter-spacing="9">AIR</text>
<text x="500" y="545" font-size="190" font-weight="700" letter-spacing="-4">100</text>
<path d="M340 580H660M340 637H660" stroke-width="5"/>
<text x="501" y="620" font-size="31" font-weight="700" letter-spacing="4">FOUNDER’S SEAL</text>
<text x="500" y="695" font-size="36" font-style="italic">Estd. 2026</text>
</g></svg>`);
