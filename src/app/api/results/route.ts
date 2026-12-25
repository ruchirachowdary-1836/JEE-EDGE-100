import { HttpError } from "@/lib/auth";
import { publicOptions, publicPost } from "@/lib/public-api";
import { hit } from "@/lib/rate-limit";
import { storeSubmission, submissionSchema } from "@/lib/site-results";

/** Finished exams from the public site. It only accepts data; nothing stored can be read back here. */
export const OPTIONS = publicOptions;
export const POST = publicPost(async (json, ip) => {
  // generous, because a whole class can share one address
  if (!hit(`results:${ip}`, 120, 3600_000).allowed) throw new HttpError(429, "Too many submissions. Try again later.");
  return storeSubmission(submissionSchema.parse(json));
});
