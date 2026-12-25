import type { MetadataRoute } from "next";
import { siteBase } from "@/lib/site";

export const dynamic = "force-dynamic";

/** Search engines and AI tools may read every public page. Private pages need a sign-in anyway. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin"] }, sitemap: `${siteBase()}/sitemap.xml` };
}
