import { z } from "zod";
import { publicOptions, publicPost } from "@/lib/public-api";
import { siteLogout } from "@/lib/site-accounts";

export const OPTIONS = publicOptions;
export const POST = publicPost(async (json) => { await siteLogout(z.object({ token: z.string().max(80) }).parse(json).token); return {}; });
