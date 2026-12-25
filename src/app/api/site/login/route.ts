import { publicOptions, publicPost } from "@/lib/public-api";
import { siteLogin, siteLoginSchema } from "@/lib/site-accounts";

/** Lets a returning student in, or answers found: false so the site can open its create-account page. */
export const OPTIONS = publicOptions;
export const POST = publicPost((json, ip) => siteLogin(siteLoginSchema.parse(json), ip));
