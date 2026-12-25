import { apiUser } from "@/lib/auth";
import { handler } from "@/lib/api";
import { db } from "@/lib/db";
import { addSamples, removeSamples } from "@/lib/sample-data";

/** Labelled sample students for demonstrations. Real students are never touched. */
export const POST = handler(async () => { await apiUser("ADMIN"); return addSamples(db); });
export const DELETE = handler(async () => { await apiUser("ADMIN"); return { removed: await removeSamples(db) }; });
