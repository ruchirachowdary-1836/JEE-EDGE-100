// Writes the ID card's artwork (no text) as two web pages. The pictures public/brand/id-front.jpg and id-back.jpg are 1712 × 1080 browser
// screenshots of them, with the animation stopped at 0.6 seconds. Usage: npx tsx scripts/brand/make-id-card-art.tsx <folder>
import { writeFileSync } from "node:fs";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
(globalThis as { React?: unknown }).React = React;
void (async () => {
  const { BackArt, FrontArt } = await import("../../src/app/(app)/dashboard/IdCardArt"), { BACK, FRONT } = await import("../../src/app/(app)/dashboard/IdCardFace");
  for (const [name, art, background] of [["id-front", <FrontArt key="f" />, FRONT], ["id-back", <BackArt key="b" />, BACK]] as const)
    writeFileSync(`${process.argv[2]}/${name}.html`, `<!doctype html><meta charset="utf-8"><body style="margin:0;background:${background};background-size:100vw 100vh">${renderToStaticMarkup(art)}`);
})();
