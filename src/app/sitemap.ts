import type { MetadataRoute } from "next";
import { PUBLIC_PAGES, siteBase } from "@/lib/site";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteBase();
  return PUBLIC_PAGES.map((p) => ({ url: `${base}${p.path}` }));
}
