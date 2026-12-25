import { publicOptions, publicPost } from "@/lib/public-api";
import { siteRegister, siteRegisterSchema } from "@/lib/site-accounts";

export const OPTIONS = publicOptions;
export const POST = publicPost((json, ip) => siteRegister(siteRegisterSchema.parse(json), ip));
