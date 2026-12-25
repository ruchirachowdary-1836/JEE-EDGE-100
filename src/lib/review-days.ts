import "server-only";
import { db } from "./db";
import { getSettings } from "./config";

/** The student's own review gaps, or the site's default ones. */
export async function reviewDaysFor(userId: string) {
  const [p, s] = await Promise.all([db.studentProfile.findUnique({ where: { userId }, select: { reviewDays: true } }), getSettings()]);
  return p?.reviewDays.length ? p.reviewDays : s.srs.mistakeReviewDays;
}
