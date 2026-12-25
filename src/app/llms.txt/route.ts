import { PUBLIC_PAGES, SITE_ABOUT, siteBase } from "@/lib/site";

export const dynamic = "force-dynamic";

/** A short description of the site for AI tools (llmstxt.org). */
export function GET() {
  const base = siteBase();
  const text = `# JEE EDGE 100

> ${SITE_ABOUT}

- Free: no adverts and nothing to buy. An account is needed for the study pages.
- Subjects: Physics, Chemistry and Mathematics, 114 topics in 54 chapters.
- Practice questions and mock tests are original. They are not real JEE questions.
- The past-paper library has JEE Main question papers from 2022 and 2023, without answer keys. Those questions are by the NTA.
- The content was checked with AI help and by scripts. No outside teacher has signed it off.
- Rankings compare students on this site only. They are not an All India Rank or an NTA percentile.
- Independent project, not connected with the NTA or the IITs. Official information: https://jeemain.nta.nic.in/ and https://jeeadv.ac.in/

## Pages

${PUBLIC_PAGES.map((p) => `- [${p.name}](${base}${p.path}): ${p.about}`).join("\n")}
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
